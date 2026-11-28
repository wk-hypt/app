import { supabase } from '../../../lib/supabase';
import { extensionFor, isImageBytes, photoBytes, PickedPhoto } from '../../services/photoFile';
import { staffRequests } from '../../dto/requests/staff';
import { BroadcastAlert } from '../../models/broadcast_alerts';
import { ParkingPasses, PassType } from '../../models/parking_passes';
import { assertZoneStatus } from '../../models/parking_zones';
import { Penalties } from '../../models/penalties';
import { Staff } from '../../models/user';
import { passFeeFor } from '../../rules/parkingFees';
import { ViolationType } from '../../rules/violations';
import { api } from '../../services/api';
import { parkingController } from '../student_page_Controller/parkingController';
import { assertCampusPassRoom, settleExpiredPasses } from '../student_page_Controller/passController';
import { recordAudit } from './dashboardController';

export interface ZoneOccupancy {
  id: string;
  name: string;
  totalSlots: number;
  occupiedSlots: number;
  availableSlots: number;
  reservedSlots: number;
  maintenanceSlots: number;
  latitude?: number;
  longitude?: number;
  status: string;
  photoUrl?: string | null;
}

export interface PendingPassView {
  pass: ParkingPasses;
  studentName: string;
  studentId: string;
  plateNumber: string;
  carModel?: string;
  roadTaxUrl?: string;
}

function passLength(passType: PassType) {
  if (passType === 'Semester') return 120;
  if (passType === 'Yearly') return 365;
  return 30;
}

async function vehicleFor(vehicleId: string) {
  try {
    return await api.vehicles.getById(vehicleId);
  } catch {
    return null;
  }
}

async function requireStaff(staffId: string) {
  try {
    return await api.staff.getByStaffId(staffId);
  } catch {
    throw new Error('The signed-in account must be a staff member.');
  }
}

export const staffController = {
  async getDashboard() {
    const [zones, pending, recentPasses, notices, approvedPasses] = await Promise.all([
      api.parking_zones.getAll(),
      api.parking_passes.getByStatus('Pending'),
      api.parking_passes.getRecent(5),
      api.broadcastAlerts.getAll(),
      api.parking_passes.getByStatus('Approved & Active'),
    ]);
    const settledPasses = await settleExpiredPasses(approvedPasses);

    const totalCapacity = zones.reduce((sum, zone) => sum + (Number(zone.total_slots) || 0), 0);
    const occupiedSlots = zones.reduce((sum, zone) => sum + (Number(zone.occupied_slots) || 0), 0);
    const activePasses = settledPasses.filter((pass) => pass.status === 'Approved & Active');

    return {
      totalCapacity,
      occupiedSlots,
      pendingApprovals: pending.length,
      activePasses: activePasses.length,
      occupancyRate: totalCapacity > 0 ? Math.round((occupiedSlots / totalCapacity) * 100) : 0,
      recentPasses,
      notices,
      zones,
    };
  },

  async broadcast(staffId: string, title: string, message: string): Promise<BroadcastAlert> {
    const staff = await requireStaff(staffId);
    const alert = await api.broadcastAlerts.create({ issued_by_staff_id: staff.staff_id, title, message });
    await recordAudit(staff.staff_id, 'Broadcast sent', alert.id, `${title}: ${message}`);
    return { ...alert, created_at: alert.created_at ?? '' };
  },

  async updateBroadcast(id: string, title: string, message: string, staffId: string) {
    await requireStaff(staffId);
    const rows = await api.broadcastAlerts.update(id, { title, message });
    await recordAudit(staffId, 'Broadcast updated', id, `${title}: ${message}`);
    return rows;
  },

  async deleteBroadcast(id: string, staffId: string) {
    await requireStaff(staffId);
    const removed = await api.broadcastAlerts.remove(id);
    await recordAudit(staffId, 'Broadcast deleted', id, 'Broadcast removed');
    return removed;
  },

  async getZoneOverview(): Promise<ZoneOccupancy[]> {
    const zones = await api.parking_zones.getAll();
    return zones.map((zone) => {
      const totalSlots = Number(zone.total_slots) || 0;
      const occupiedSlots = Number(zone.occupied_slots) || 0;
      return {
        id: zone.id,
        name: zone.zone_name,
        totalSlots,
        occupiedSlots,
        availableSlots: Math.max(0, totalSlots - occupiedSlots),
        reservedSlots: 0,
        maintenanceSlots: 0,
        latitude: zone.latitude,
        longitude: zone.longitude,
        status: zone.status,
        photoUrl: zone.photo_url,
      };
    });
  },

  async adjustOccupancy(zone: ZoneOccupancy, delta: number, staffId: string) {
    await requireStaff(staffId);
    const next = Math.min(zone.totalSlots, Math.max(0, zone.occupiedSlots + delta));
    await api.parking_zones.update(zone.id, { occupied_slots: next });
    await recordAudit(staffId, 'Zone occupancy changed', zone.id, `${zone.name}: ${zone.occupiedSlots} -> ${next}`);
  },

  async getPendingPasses(): Promise<PendingPassView[]> {
    const pending = await api.parking_passes.getByStatus('Pending');
    return Promise.all(pending.map((pass) => this.toPassView(pass)));
  },

  async toPassView(pass: ParkingPasses): Promise<PendingPassView> {
    const [student, car] = await Promise.all([
      api.students.checkExists(pass.student_id),
      vehicleFor(pass.vehicle_id),
    ]);
    return {
      pass,
      studentName: student?.full_name || 'Unknown student',
      studentId: student?.student_id || pass.student_id,
      plateNumber: car?.plate_number || '',
      carModel: car?.car_model,
      roadTaxUrl: car?.road_tax_url,
    };
  },

  async decidePass(passId: string, status: 'Approved & Active' | 'Rejected', staffId: string, feedback?: string) {
    await requireStaff(staffId);
    const pass = await api.parking_passes.getById(passId);
    if (pass.status !== 'Pending') {
      throw new Error('This application is no longer pending.');
    }

    if (status === 'Rejected') {
      const reason = feedback?.trim();
      if (!reason) throw new Error('A rejection reason is required.');
      const updated = await api.parking_passes.updateStatus(passId, 'Rejected');
      await recordAudit(staffId, 'Pass rejected', passId, reason);
      return updated;
    }

    await assertCampusPassRoom();
    const fee = passFeeFor(pass.pass_type, pass.valid_from, pass.valid_until);
    const wallet = await api.wallets.getByStudent(pass.student_id);
    if (!wallet) throw new Error('This student has not activated a wallet.');
    const balance = Number(wallet.balance);
    if (balance < fee) {
      throw new Error(`Student wallet has RM ${balance.toFixed(2)}. This pass costs RM ${fee.toFixed(2)}.`);
    }
    const start = new Date();
    const end = new Date(start);
    end.setDate(end.getDate() + passLength(pass.pass_type));
    const keepsSemesterDates = pass.pass_type === 'Semester';
    const updated = await api.parking_passes.update(passId, {
      status: 'Approved & Active',
      valid_from: keepsSemesterDates ? pass.valid_from : start.toISOString(),
      valid_until: keepsSemesterDates ? pass.valid_until : end.toISOString(),
    });
    try {
      await parkingController.payForPass(pass.student_id, pass.id, fee);
    } catch (error) {
      await api.parking_passes.updateStatus(passId, 'Pending');
      throw error;
    }
    await recordAudit(staffId, 'Pass approved', passId, `RM ${fee.toFixed(2)} charged to ${pass.student_id}`);
    return updated;
  },

  async lookupByPlate(plate: string): Promise<PendingPassView[]> {
    const passes = await api.parking_passes.getByPlate(plate);
    return Promise.all(passes.map((pass) => this.toPassView(pass)));
  },

  async deletePass(passId: string) {
    return api.parking_passes.remove(passId);
  },

  async uploadZonePhoto(zoneId: string, photo: PickedPhoto) {
    const bytes = await photoBytes(photo);
    if (!isImageBytes(bytes)) throw new Error('Could not read the zone photo. Please choose it again.');
    const ext = extensionFor(photo.mimeType, bytes);
    const path = `zones/${zoneId}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('zone_photos').upload(path, bytes, {
      contentType: photo.mimeType ?? 'image/jpeg',
      upsert: false,
    });
    if (error) throw error;
    const { data } = supabase.storage.from('zone_photos').getPublicUrl(path);
    if (!data.publicUrl) throw new Error('The zone photo was uploaded, but its address is missing.');
    return data.publicUrl;
  },

  async createZone(zone: { id: string; zone_name: string; total_slots: number; latitude: number; longitude: number; photo?: PickedPhoto }, staffId: string) {
    await requireStaff(staffId);
    const id = zone.id.trim();
    const zoneName = zone.zone_name.trim();
    const slots = Number(zone.total_slots);
    const latitude = Number(zone.latitude);
    const longitude = Number(zone.longitude);
    if (!id || !zoneName) throw new Error('Zone ID and name are required.');
    if (!Number.isInteger(slots) || slots < 1) throw new Error('Slots must be a whole number of at least 1.');
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new Error('Latitude must be between -90 and 90.');
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new Error('Longitude must be between -180 and 180.');
    const photoUrl = zone.photo?.uri ? await this.uploadZonePhoto(id, zone.photo) : null;
    const created = await api.parking_zones.create({ id, zone_name: zoneName, total_slots: slots, latitude, longitude, status: 'Open', photo_url: photoUrl });
    await recordAudit(staffId, 'Zone created', created.id, `${zoneName}, ${slots} slots`);
    return created;
  },

  async updateZone(zoneId: string, updates: { zone_name?: string; total_slots?: number; status?: string; description?: string; photo?: PickedPhoto }, staffId: string) {
    await requireStaff(staffId);
    if (updates.status) assertZoneStatus(updates.status);
    const replacingPhoto = Boolean(updates.photo?.base64) || Boolean(updates.photo?.uri && !updates.photo.uri.startsWith('http'));
    const photoUrl = replacingPhoto && updates.photo ? await this.uploadZonePhoto(zoneId, updates.photo) : undefined;
    const rows = await api.parking_zones.update(zoneId, {
      zone_name: updates.zone_name,
      total_capacity: updates.total_slots,
      status: updates.status,
      photo_url: photoUrl,
    });
    await recordAudit(staffId, 'Zone updated', zoneId, `${updates.zone_name || zoneId} status ${updates.status || 'unchanged'}`);
    return rows;
  },

  async holdSlots(staffId: string, zoneId: string, title: string, start: string, end: string, quantity: number) {
    await requireStaff(staffId);
    const zone = await api.parking_zones.getById(zoneId);
    const available = Math.max(0, Number(zone.total_slots || 0) - Number(zone.occupied_slots || 0));
    const count = Number(quantity);
    if (!title.trim() || !start.trim() || !end.trim()) throw new Error('Enter the event title, start, and end.');
    if (!Number.isFinite(count) || count <= 0) throw new Error('Enter how many slots to hold.');
    if (count > available) throw new Error(`Only ${available} slots are available.`);
    await api.parking_zones.update(zoneId, { occupied_slots: Number(zone.occupied_slots || 0) + count });
    await recordAudit(staffId, 'Event slot hold', zoneId, `${title.trim()} | ${start.trim()} | ${end.trim()} | ${count} | ${zoneId}`);
  },

  async currentSessions() {
    const [logs, zones] = await Promise.all([
      api.parking_logs.listParked(),
      api.parking_zones.getAll(),
    ]);
    return Promise.all(logs.map(async (log) => {
      const car = await api.vehicles.getById(log.vehicle_id).catch(() => null);
      const zone = zones.find((item) => item.id === log.zone_id);
      return {
        id: log.id,
        plate: car?.plate_number || 'Unknown plate',
        zone: zone?.zone_name || log.zone_id,
        parkedAt: log.parked_at,
      };
    }));
  },

  async feeSummary(from: string, until: string) {
    const [transactions, unpaid] = await Promise.all([
      api.transactions.getAll(),
      api.penalties.getByStatus('unpaid'),
    ]);
    const start = new Date(`${from}T00:00:00`).getTime();
    const end = new Date(`${until}T23:59:59`).getTime();
    const inRange = transactions.filter((row) => {
      const time = new Date(row.created_at).getTime();
      return time >= start && time <= end;
    });
    const total = (type: string) => inRange.filter((row) => row.type === type).reduce((sum, row) => sum + Number(row.amount || 0), 0);
    return {
      parking: total('parking'),
      passFee: total('pass_fee'),
      penalty: total('penalty_fine'),
      unpaid: unpaid.length,
    };
  },

  async deleteZone(zoneId: string, staffId: string) {
    await requireStaff(staffId);
    const removed = await api.parking_zones.delete(zoneId);
    await recordAudit(staffId, 'Zone deleted', zoneId, 'Zone removed');
    return removed;
  },

  async deactivateStudent(studentId: string, staffId: string) {
    await requireStaff(staffId);
    const student = await api.students.checkExists(studentId.trim());
    if (!student) {
      throw new Error('Student ID not found.');
    }
    const removed = await api.students.remove(studentId.trim());
    await recordAudit(staffId, 'Student deactivated', studentId.trim(), student.full_name || studentId.trim());
    return removed;
  },

  async updateProfile(staff: Staff, updates: Partial<staffRequests>): Promise<Staff> {
    await requireStaff(staff.staff_id);
    const rows = await api.staff.update(staff.staff_id, updates);
    const saved = rows[0];
    await recordAudit(staff.staff_id, 'Staff profile updated', staff.staff_id, updates.full_name || staff.full_name || staff.staff_id);
    return {
      ...staff,
      full_name: saved?.full_name || updates.full_name,
      email: saved?.email || updates.email,
      department: saved?.department || updates.department || undefined,
      user_type: 'staff',
    };
  },

  async issuePenalty(plateNumber: string, staffId: string, violation: ViolationType, issuedAt: string, remarks?: string): Promise<Penalties> {
    await requireStaff(staffId);
    const plate = plateNumber.trim().toUpperCase();
    const car = await api.vehicles.getByPlate(plate);
    const reason = remarks?.trim() ? `${violation.label}. ${remarks.trim()}` : violation.label;
    const issued = await api.penalties.create({
      student_id: car?.student_id ?? null,
      issued_by_staff_id: staffId,
      qr_code_hash: `PEN-${Date.now()}-${plate.replace(/\s/g, '')}`,
      reason,
      amount: violation.amount,
      status: 'unpaid',
      plate_number: plate,
      issued_at: issuedAt,
    });
    await recordAudit(staffId, 'Penalty issued', issued.id, `${issued.plate_number} ${violation.label} RM ${Number(issued.amount).toFixed(2)} ${issued.qr_code_hash}`);
    return issued;
  },

  async updateUnpaidPenalty(penaltyId: string, plateNumber: string, reason: string) {
    const row = await api.penalties.getById(penaltyId);
    if (row.status === 'paid') throw new Error('A paid penalty cannot be changed.');
    const plate = plateNumber.trim().toUpperCase();
    const text = reason.trim();
    if (!plate || !text) throw new Error('Enter a plate and a reason.');
    const rows = await api.penalties.update(penaltyId, { plate_number: plate, reason: text });
    return rows[0];
  },

  async removeUnpaidPenalty(penaltyId: string) {
    const row = await api.penalties.getById(penaltyId);
    if (row.status === 'paid') throw new Error('A paid penalty cannot be removed.');
    await api.penalties.remove(penaltyId);
  },

  async getStaffMetrics(staffId: string) {
    const [pending, recent] = await Promise.all([
      api.parking_passes.getByStatus('Pending'),
      api.parking_passes.getRecent(20),
    ]);
    const approved = recent.filter((pass) => pass.status === 'Approved & Active').length;
    const rejected = recent.filter((pass) => pass.status === 'Rejected').length;
    return {
      staffId,
      pendingTaskCount: pending.length,
      approvalsToday: approved,
      overridesCount: rejected,
    };
  },
};
