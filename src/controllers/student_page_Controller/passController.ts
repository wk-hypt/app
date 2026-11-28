import { supabase } from '../../../lib/supabase';
import { ParkingPasses, PassType } from '../../models/parking_passes';
import { CAMPUS_PASS_LIMIT, isVipZoneName, semesterPassFee, VIP_STUDENT_LIMIT } from '../../rules/parkingFees';
import { api } from '../../services/api';
import { extensionFor, isImageBytes, photoBytes, PickedPhoto } from '../../services/photoFile';

function durationForType(passType: string) {
  if (passType.startsWith('Semester')) return 120;
  if (passType.startsWith('Yearly')) return 365;
  return 30;
}

function toPassType(passType: string): PassType {
  if (passType.startsWith('Yearly')) return 'Yearly';
  if (passType.startsWith('Semester')) return 'Semester';
  return 'Monthly';
}

export async function settleExpiredPasses(passes: ParkingPasses[]): Promise<ParkingPasses[]> {
  const now = Date.now();
  const due = passes.filter((pass) => pass.status === 'Approved & Active' && new Date(pass.valid_until).getTime() < now);
  await Promise.all(due.map((pass) => api.parking_passes.updateStatus(pass.id, 'Expired').catch(() => null)));
  if (!due.length) return passes;
  const ids = new Set(due.map((pass) => pass.id));
  return passes.map((pass) => (ids.has(pass.id) ? { ...pass, status: 'Expired' as const } : pass));
}

function rangesOverlap(from: string, until: string, otherFrom: string, otherUntil: string) {
  return new Date(from).getTime() < new Date(otherUntil).getTime() && new Date(otherFrom).getTime() < new Date(until).getTime();
}

async function activeApprovedPasses() {
  const rows = await api.parking_passes.getByStatus('Approved & Active');
  const settled = await settleExpiredPasses(rows);
  const now = Date.now();
  return settled.filter((pass) => pass.status === 'Approved & Active' && new Date(pass.valid_until).getTime() >= now);
}

export async function campusPassQuota() {
  const active = await activeApprovedPasses();
  return { used: active.length, limit: CAMPUS_PASS_LIMIT };
}

export async function assertCampusPassRoom() {
  const { used, limit } = await campusPassQuota();
  if (used >= limit) {
    throw new Error(`Campus pass quota is full (${used}/${limit}).`);
  }
}

export async function assertVipStudentRoom(studentId: string) {
  const own = await settleExpiredPasses(await api.parking_passes.getByUser(studentId));
  const now = Date.now();
  const hasPass = own.some((pass) => pass.status === 'Approved & Active' && new Date(pass.valid_until).getTime() >= now);
  if (!hasPass) {
    throw new Error('VIP zones are limited to students with an active pass.');
  }
  const zones = await api.parking_zones.getAll();
  const vipIds = zones.filter((zone) => isVipZoneName(zone.zone_name)).map((zone) => zone.id);
  if (!vipIds.length) return;
  const logs = await api.parking_logs.getByZones(vipIds);
  const approvedStudents = new Set((await activeApprovedPasses()).map((pass) => pass.student_id));
  const holders = new Set(logs.map((log) => log.student_id).filter((id) => approvedStudents.has(id)));
  if (!holders.has(studentId) && holders.size >= VIP_STUDENT_LIMIT) {
    throw new Error(`VIP zones already have ${VIP_STUDENT_LIMIT} approved students.`);
  }
}

export const passController = {
  async getStudentPasses(studentId: string) {
    const [loaded, cars] = await Promise.all([
      api.parking_passes.getByUser(studentId),
      api.vehicles.getByUserId(studentId),
    ]);
    const passes = await settleExpiredPasses(loaded);
    const activePass = passes.find((pass) => pass.status === 'Approved & Active')
      ?? passes.find((pass) => pass.status === 'Pending')
      ?? null;
    return { passes, cars, activePass };
  },

  async applyPass(studentId: string, plateNumber: string, passType: string, semester?: { from: string; until: string }): Promise<ParkingPasses[]> {
    await assertCampusPassRoom();
    const car = await api.vehicles.getByPlate(plateNumber);
    if (!car || car.student_id !== studentId) throw new Error('Register this vehicle first.');
    const type = toPassType(passType);
    const now = new Date();
    let validFrom = now.toISOString();
    let validUntil = new Date(now);
    if (type === 'Semester') {
      if (!semester?.from || !semester.until) throw new Error('Enter the semester start and end dates.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(semester.from) || !/^\d{4}-\d{2}-\d{2}$/.test(semester.until)) {
        throw new Error('Semester dates must be YYYY-MM-DD.');
      }
      semesterPassFee(semester.from, semester.until);
      validFrom = new Date(`${semester.from}T00:00:00`).toISOString();
      validUntil = new Date(`${semester.until}T00:00:00`);
    } else {
      validUntil.setDate(validUntil.getDate() + durationForType(type));
    }
    const existing = await api.parking_passes.getByUser(studentId);
    const clash = existing.find((pass) => (
      pass.pass_type === type
      && (pass.status === 'Pending' || pass.status === 'Approved & Active')
      && rangesOverlap(validFrom, validUntil.toISOString(), pass.valid_from, pass.valid_until)
    ));
    if (clash) {
      throw new Error('You already have a pending or active pass of this type for those dates.');
    }
    const created = await api.parking_passes.create({
      student_id: studentId,
      vehicle_id: car.id,
      pass_type: type,
      status: 'Pending',
      valid_from: validFrom,
      valid_until: validUntil.toISOString(),
    });
    return created.map((pass) => ({ ...pass, created_at: pass.created_at ?? undefined }));
  },

  async uploadRoadTax(studentId: string, photo: PickedPhoto) {
    const bytes = await photoBytes(photo);
    if (!isImageBytes(bytes)) throw new Error('Could not read the road tax photo. Please choose it again.');
    const ext = extensionFor(photo.mimeType, bytes);
    const path = `road-tax/${studentId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('road_tax').upload(path, bytes, {
      contentType: photo.mimeType ?? 'image/jpeg',
      upsert: true,
    });
    if (error) throw error;
    const { data } = supabase.storage.from('road_tax').getPublicUrl(path);
    return data.publicUrl || path;
  },

  async registerVehicle(studentId: string, plateNumber: string, carModel: string, color: string, roadTaxUrl: string) {
    const taxUrl = roadTaxUrl.trim();
    if (!taxUrl) throw new Error('A road tax photo is required.');
    const plate = plateNumber.trim().toUpperCase();
    const created = await api.vehicles.register({
      student_id: studentId,
      plate_number: plate,
      car_model: carModel.trim(),
      color: color.trim(),
      road_tax_url: taxUrl,
    });
    await this.attachPenalties(studentId, plate);
    return created;
  },

  async updateVehicle(carId: string, plateNumber: string, carModel: string, color: string, roadTaxUrl: string) {
    const taxUrl = roadTaxUrl.trim();
    if (!taxUrl) throw new Error('A road tax photo is required.');
    const plate = plateNumber.trim().toUpperCase();
    const updated = await api.vehicles.update(carId, {
      plate_number: plate,
      car_model: carModel.trim(),
      color: color.trim(),
      road_tax_url: taxUrl,
    });
    const ownerId = updated[0]?.student_id;
    if (ownerId) await this.attachPenalties(ownerId, plate);
    return updated;
  },

  async attachPenalties(studentId: string, plateNumber: string) {
    return api.penalties.claimByPlate(plateNumber, studentId);
  },

  async deleteVehicle(carId: string) {
    try {
      return await api.vehicles.delete(carId);
    } catch (error: any) {
      const message = String(error?.message || '');
      if (message.includes('passes_vehicle_fk')) {
        throw new Error('This vehicle still has a parking pass. Cancel the pass first.');
      }
      if (message.includes('logs_vehicle_fk')) {
        throw new Error('This vehicle has parking history, so it cannot be removed.');
      }
      throw error;
    }
  },

  canRefundPass(pass: { status: string; valid_from?: string }, now = Date.now()) {
    if (pass.status !== 'Approved & Active' || !pass.valid_from) return false;
    const started = new Date(pass.valid_from).getTime();
    return Number.isFinite(started) && now - started >= 15 * 24 * 60 * 60 * 1000;
  },

  async cancelPass(studentId: string, passId: string) {
    const data = await this.getStudentPasses(studentId);
    const pass = data.passes.find((item) => item.id === passId);
    if (!pass) throw new Error('This pass is not on your account.');
    if (pass.status === 'Pending') {
      await api.parking_passes.updateStatus(passId, 'Cancelled');
      return 0;
    }
    if (pass.status !== 'Approved & Active') {
      throw new Error('This pass can no longer be cancelled.');
    }
    if (!this.canRefundPass(pass)) {
      throw new Error('A refund is available only after this pass has been active for 15 days.');
    }
    let refunded = 0;
    const wallet = await api.wallets.getByStudent(studentId);
    if (wallet) {
      const fees = (await api.transactions.getByWallet(wallet.id)).filter((row) => row.type === 'pass_fee' && row.pass_id === passId);
      for (const row of fees) {
        const latest = await api.wallets.getById(wallet.id);
        const amount = Number(row.amount);
        await api.wallets.update(wallet.id, { balance: Number(latest.balance) + amount });
        await api.transactions.remove(row.id);
        refunded += amount;
      }
    }
    await api.parking_passes.updateStatus(passId, 'Cancelled');
    return refunded;
  },

  async deleteOwnPass(studentId: string, passId: string) {
    const data = await this.getStudentPasses(studentId);
    const pass = data.passes.find((item) => item.id === passId);
    if (!pass) throw new Error('This pass is not on your account.');
    if (pass.status !== 'Approved & Active' && pass.status !== 'Rejected') {
      throw new Error('Only an approved or rejected pass can be deleted.');
    }
    const wallet = await api.wallets.getByStudent(studentId);
    if (wallet) {
      const linked = (await api.transactions.getByWallet(wallet.id)).filter((row) => row.pass_id === passId);
      await Promise.all(linked.map((row) => api.transactions.update(row.id, { pass_id: null })));
    }
    await api.parking_passes.remove(passId);
  },

  campusPassQuota,

  remainingTime(endDate: string) {
    const end = endDate.includes('T') ? new Date(endDate) : new Date(`${endDate}T23:59:59`);
    const diff = end.getTime() - Date.now();
    if (diff <= 0) {
      return 'Expired';
    }
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    return `${days}d ${hours}h remaining`;
  },
};
