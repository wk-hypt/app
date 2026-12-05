import { PickedPhoto, uploadRoadTax as storeRoadTax } from '../../../lib/storage';
import { ParkingPasses, PassType } from '../../models/parking_passes';
import { CAMPUS_PASS_LIMIT, isVipZoneName, passCancelRefund, passFeeFor, semesterPassFee, VIP_STUDENT_LIMIT } from '../../rules/parkingFees';
import { limitError, plateFormatError } from '../../rules/fields';
import { api } from '../../services/api';

function vehiclePlate(plateNumber: string) {
  const plate = plateNumber.trim().toUpperCase();
  const problem = limitError('plate', plate) || plateFormatError(plate);
  if (problem) throw new Error(problem);
  return plate;
}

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

export async function rejectPendingWhileHolding(passes: ParkingPasses[]): Promise<ParkingPasses[]> {
  const now = Date.now();
  const holding = passes.some((pass) => pass.status === 'Approved & Active' && new Date(pass.valid_until).getTime() >= now);
  if (!holding) return passes;
  const pending = passes.filter((pass) => pass.status === 'Pending');
  await Promise.all(pending.map((pass) => api.parking_passes.updateStatus(pass.id, 'Rejected').catch(() => null)));
  if (!pending.length) return passes;
  const ids = new Set(pending.map((pass) => pass.id));
  return passes.map((pass) => (ids.has(pass.id) ? { ...pass, status: 'Rejected' as const } : pass));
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
    throw new Error(`Pass quota is full (${used}/${limit}).`);
  }
}

export async function assertVipStudentRoom(studentId: string, vehicleId?: string) {
  const own = await settleExpiredPasses(await api.parking_passes.getByUser(studentId));
  const now = Date.now();
  const hasPass = own.some((pass) => {
    if (vehicleId && pass.vehicle_id !== vehicleId) return false;
    if (pass.status !== 'Approved & Active') return false;
    return new Date(pass.valid_until).getTime() >= now;
  });
  if (!hasPass) {
    throw new Error('VIP zones need an active pass on this vehicle.');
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
    const passes = await rejectPendingWhileHolding(await settleExpiredPasses(loaded));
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
      if (!semester?.until?.trim()) throw new Error('Enter the end date.');
      try {
        semesterPassFee(semester.from, semester.until);
      } catch {
        throw new Error('Enter the end date.');
      }
      validFrom = new Date(`${semester.from}T00:00:00`).toISOString();
      validUntil = new Date(`${semester.until}T00:00:00`);
    } else {
      validUntil.setDate(validUntil.getDate() + durationForType(type));
    }
    const existing = await settleExpiredPasses(await api.parking_passes.getByUser(studentId));
    const holding = existing.find((pass) => pass.status === 'Approved & Active' && new Date(pass.valid_until).getTime() >= Date.now());
    if (holding) throw new Error('You already hold a pass.');
    const clash = existing.find((pass) => (
      pass.pass_type === type
      && (pass.status === 'Pending' || pass.status === 'Approved & Active')
      && rangesOverlap(validFrom, validUntil.toISOString(), pass.valid_from, pass.valid_until)
    ));
    if (clash) {
      throw new Error('You already have this pass.');
    }
    const fee = passFeeFor(type, validFrom, validUntil.toISOString());
    const wallet = await api.wallets.getByStudent(studentId);
    if (!wallet) throw new Error('Activate your wallet first.');
    if (Number(wallet.balance) < fee) throw new Error(`Not enough balance. Pass costs RM ${fee.toFixed(2)}.`);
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
    return storeRoadTax(studentId, photo);
  },

  async registerVehicle(studentId: string, plateNumber: string, carModel: string, color: string, roadTaxUrl: string) {
    const taxUrl = roadTaxUrl.trim();
    if (!taxUrl) throw new Error('Add a road tax photo.');
    const plate = vehiclePlate(plateNumber);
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
    if (!taxUrl) throw new Error('Add a road tax photo.');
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
    return api.vehicles.delete(carId);
  },

  refundForPass(pass: { status: string; pass_type?: string; valid_until?: string }, now = Date.now()) {
    if (pass.status !== 'Approved & Active') return { days: 0, months: 0, amount: 0 };
    return passCancelRefund(pass.valid_until, pass.pass_type, now);
  },

  canRefundPass(pass: { status: string; pass_type?: string; valid_until?: string }, now = Date.now()) {
    return this.refundForPass(pass, now).amount > 0;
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
    const { amount } = this.refundForPass(pass);
    if (amount <= 0) {
      await api.parking_passes.updateStatus(passId, 'Cancelled');
      return 0;
    }
    const wallet = await api.wallets.getByStudent(studentId);
    if (wallet) {
      const latest = await api.wallets.getById(wallet.id);
      await api.wallets.update(wallet.id, { balance: Number(latest.balance) + amount });
      await api.transactions.create({
        wallet_id: wallet.id,
        amount,
        type: 'topup',
        status: 'completed',
        reference_id: 'pass-refund',
        pass_id: passId,
        penalty_id: null,
        parking_log_id: null,
      });
    }
    await api.parking_passes.updateStatus(passId, 'Cancelled');
    return wallet ? amount : 0;
  },

  async deleteOwnPass(studentId: string, passId: string) {
    const data = await this.getStudentPasses(studentId);
    const pass = data.passes.find((item) => item.id === passId);
    if (!pass) throw new Error('This pass is not on your account.');
    if (pass.status === 'Approved & Active') throw new Error('A pass you are holding cannot be deleted.');
    if (pass.status !== 'Cancelled' && pass.status !== 'Rejected') {
      throw new Error(pass.status === 'Pending' ? 'Cancel the application first.' : 'Only a cancelled or rejected pass can be deleted.');
    }
    await api.parking_passes.hideFromStudent(passId);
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
