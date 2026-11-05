import { api } from '../services/api';
import { Pass } from '../types/parking_passes';
import { ParkingSlot } from '../types/parking_slot';

export interface ZoneOccupancy {
  id: string;
  name: string;
  totalSlots: number;
  occupiedSlots: number;
  availableSlots: number;
  reservedSlots: number;
  maintenanceSlots: number;
  slots: ParkingSlot[];
  latitude?: number;
  longitude?: number;
}

export interface PendingPassView {
  pass: Pass;
  studentName: string;
  studentId: string;
  roadTaxUrl?: string;
}

function summarizeZone(
  id: string,
  name: string,
  declaredTotal: number,
  slots: ParkingSlot[],
): ZoneOccupancy {
  const occupiedSlots = slots.filter((slot) => slot.status === 'Occupied').length;
  const reservedSlots = slots.filter((slot) => slot.status === 'Reserved').length;
  const maintenanceSlots = slots.filter((slot) => slot.status === 'Maintenance').length;
  const totalSlots = slots.length || declaredTotal;
  const availableSlots = Math.max(0, totalSlots - occupiedSlots - reservedSlots - maintenanceSlots);

  return {
    id,
    name,
    totalSlots,
    occupiedSlots,
    availableSlots,
    reservedSlots,
    maintenanceSlots,
    slots,
  };
}

export const staffController = {
  async getDashboard() {
    const [zones, pending, recentPasses, notices] = await Promise.all([
      api.parkingZones.getAll(),
      api.passes.getByStatus('Pending'),
      api.passes.getRecent(5),
      api.notifications.getAll(),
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

  async broadcast(title: string, message: string) {
    return api.notifications.create({ title, message, is_active: true });
  },

  async updateBroadcast(id: string, title: string, message: string, isActive: boolean) {
    return api.notifications.update(id, { title, message, is_active: isActive });
  },

  async deleteBroadcast(id: string) {
    return api.notifications.remove(id);
  },

  async getZoneOverview(): Promise<ZoneOccupancy[]> {
    const zones = await api.parkingZones.getAll();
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
        slots: [],
        latitude: zone.latitude,
        longitude: zone.longitude,
      };
    });
  },

  async adjustOccupancy(zone: ZoneOccupancy, delta: number) {
    const next = Math.min(zone.totalSlots, Math.max(0, zone.occupiedSlots + delta));
    await api.parkingZones.update(zone.id, { occupied_slots: next });
  },

  async getPendingPasses(): Promise<PendingPassView[]> {
    const pending = await api.passes.getByStatus('Pending');
    return Promise.all(
      pending.map(async (pass) => {
        const student = await api.students.checkExists(pass.student_id);
        const car = await api.cars.getByPlate(pass.plate_number).catch(() => null);
        return {
          pass,
          studentName: student?.full_name || 'Unknown student',
          studentId: student?.student_id || pass.student_id,
          roadTaxUrl: car?.road_tax_url,
        };
      }),
    );
  },

  async decidePass(passId: string, status: Extract<Pass['status'], 'Active' | 'Rejected'>, feedback?: string) {
    const updated = await api.passes.updateStatus(passId, status);
    if (status === 'Rejected' && feedback) {
      await api.notifications.create({
        title: 'Pass application rejected',
        message: feedback,
        is_active: true,
      });
    }
    return updated;
  },

  async lookupByPlate(plate: string) {
    const passes = await api.passes.getByPlate(plate);
    return Promise.all(
      passes.map(async (pass) => {
        const student = await api.students.checkExists(pass.student_id);
        const car = await api.cars.getByPlate(pass.plate_number).catch(() => null);
        return {
          pass,
          studentName: student?.full_name || 'Unknown student',
          studentId: student?.student_id || pass.student_id,
          roadTaxUrl: car?.road_tax_url,
        };
      }),
    );
  },

  async deletePass(passId: string) {
    return api.passes.remove(passId);
  },

  async createZone(zone: { zone_name: string; total_slots: number; latitude: number; longitude: number; description?: string }) {
    return api.parkingZones.create(zone);
  },

  async updateZone(zoneId: string, updates: { zone_name?: string; total_slots?: number; description?: string }) {
    return api.parkingZones.update(zoneId, updates);
  },

  async deleteZone(zoneId: string) {
    return api.parkingZones.delete(zoneId);
  },

  async addSlot(zoneId: string, slotNumber: string) {
    return api.parkingSlots.create({ zone_id: zoneId, slot_number: slotNumber, status: 'Available' });
  },

  async removeSlot(slotId: string) {
    return api.parkingSlots.delete(slotId);
  },

  async toggleZoneMaintenance(zone: ZoneOccupancy) {
    const closed = zone.maintenanceSlots > 0 && zone.maintenanceSlots >= zone.slots.length;
    await api.parkingSlots.setZoneStatus(zone.id, closed ? 'Available' : 'Maintenance');
  },

  async deactivateStudent(studentId: string) {
    const student = await api.students.checkExists(studentId.trim());
    if (!student) {
      throw new Error('Student ID not found.');
    }
    return api.students.remove(studentId.trim());
  },

  async getStaffMetrics(staffId: string) {
    const [pending, recent] = await Promise.all([
      api.passes.getByStatus('Pending'),
      api.passes.getRecent(20),
    ]);
    const approved = recent.filter((pass) => pass.status === 'Active').length;
    const rejected = recent.filter((pass) => pass.status === 'Rejected').length;
    return {
      staffId,
      pendingTaskCount: pending.length,
      approvalsToday: approved,
      overridesCount: rejected,
    };
  },
};
