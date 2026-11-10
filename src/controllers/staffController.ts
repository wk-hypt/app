import { passFeeFor } from '../constants/parkingFees';
import { staffAccRequests } from '../dto/requests/staffAccRequests';
import { BroadcastAlert } from '../models/broadcast_alerts';
import { ParkingPasses, PassType } from '../models/parking_passes';
import { Staff } from '../models/user';
import { recordAudit } from '../services/audit';
import { api } from '../services/api';
import { parkingController } from './parkingController';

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
}

export interface PendingPassView {
  pass: ParkingPasses;
  studentName: string;
  studentId: string;
  plateNumber: string;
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

async function notifyStudent(studentId: string, title: string, body: string) {
  try {
    await api.notifications.create({ student_id: studentId, title, body });
  } catch (error) {
    console.log(error);
  }
}

export const staffController = {
  async getDashboard() {
    const [zones, pending, recentPasses, notices] = await Promise.all([
      api.parking_zones.getAll(),
      api.parking_passes.getByStatus('Pending'),
      api.parking_passes.getRecent(5),
      api.broadcastAlerts.getAll(),
    ]);

    const totalCapacity = zones.reduce((sum, zone) => sum + (Number(zone.total_slots) || 0), 0);
    const occupiedSlots = zones.reduce((sum, zone) => sum + (Number(zone.occupied_slots) || 0), 0);
    const activePasses = recentPasses.filter((pass) => pass.status === 'Approved & Active');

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
    const alert = await api.broadcastAlerts.create({ issued_by_staff_id: staffId, title, message });
    await recordAudit(staffId, 'Broadcast sent', alert.id, `${title}: ${message}`);
    return alert;
  },

  async updateBroadcast(id: string, title: string, message: string, staffId: string) {
    const rows = await api.broadcastAlerts.update(id, { title, message });
    await recordAudit(staffId, 'Broadcast updated', id, `${title}: ${message}`);
    return rows;
  },

  async deleteBroadcast(id: string, staffId: string) {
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
      };
    });
  },

  async adjustOccupancy(zone: ZoneOccupancy, delta: number, staffId: string) {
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
      roadTaxUrl: car?.road_tax_url,
    };
  },

  async decidePass(passId: string, status: 'Approved & Active' | 'Rejected', staffId: string, feedback?: string) {
    const pass = await api.parking_passes.getById(passId);
    if (pass.status !== 'Pending') {
      throw new Error('This application is no longer pending.');
    }

    if (status === 'Rejected') {
      const updated = await api.parking_passes.updateStatus(passId, 'Rejected');
      await notifyStudent(pass.student_id, 'Pass application rejected', feedback || 'Your pass application was rejected. No fee was charged.');
      await recordAudit(staffId, 'Pass rejected', passId, feedback || 'No fee charged');
      return updated;
    }

    const fee = passFeeFor(pass.pass_type, pass.valid_from, pass.valid_until);
    const balance = await parkingController.walletBalance(pass.student_id);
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
    await notifyStudent(pass.student_id, 'Pass approved', `Your pass is active. RM ${fee.toFixed(2)} was taken from your wallet.`);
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

  async createZone(zone: { zone_name: string; total_slots: number; latitude: number; longitude: number; description?: string }, staffId: string) {
    const created = await api.parking_zones.create(zone);
    await recordAudit(staffId, 'Zone created', created.id, `${zone.zone_name}, ${zone.total_slots} slots`);
    return created;
  },

  async updateZone(zoneId: string, updates: { zone_name?: string; total_slots?: number; status?: string; description?: string }, staffId: string) {
    const rows = await api.parking_zones.update(zoneId, updates);
    await recordAudit(staffId, 'Zone updated', zoneId, updates.zone_name || zoneId);
    return rows;
  },

  async deleteZone(zoneId: string, staffId: string) {
    const removed = await api.parking_zones.delete(zoneId);
    await recordAudit(staffId, 'Zone deleted', zoneId, 'Zone removed');
    return removed;
  },

  async deactivateStudent(studentId: string, staffId: string) {
    const student = await api.students.checkExists(studentId.trim());
    if (!student) {
      throw new Error('Student ID not found.');
    }
    const removed = await api.students.remove(studentId.trim());
    await recordAudit(staffId, 'Student deactivated', studentId.trim(), student.full_name || studentId.trim());
    return removed;
  },

  async updateProfile(staff: Staff, updates: staffAccRequests): Promise<Staff> {
    const rows = await api.staff.update(staff.staff_id, updates);
    const saved = rows[0];
    await recordAudit(staff.staff_id, 'Staff profile updated', staff.staff_id, updates.full_name);
    return {
      ...staff,
      full_name: saved?.full_name || updates.full_name,
      email: saved?.email || updates.email,
      department: saved?.department || updates.department,
      user_type: 'staff',
    };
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
