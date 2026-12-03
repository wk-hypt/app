import { CampusParkingLot, ParkingZone } from '../../models/parking_zones';
import { heldOnDay, todayKey } from '../../rules/zoneHolds';
import { api } from '../../services/api';

function toLot(zone: ParkingZone, held: number): CampusParkingLot {
  const total = Number(zone.total_slots) || 0;
  const occupied = (Number(zone.occupied_slots) || 0) + held;
  return {
    ...zone,
    latitude: Number(zone.latitude),
    longitude: Number(zone.longitude),
    total_slots: total,
    occupied_slots: occupied,
    area: 'Campus',
    availableSlot: Math.max(0, total - occupied),
  };
}

export const MapController = {
  async loadAllZonesWithAvailability(): Promise<CampusParkingLot[]> {
    const [zones, holds] = await Promise.all([
      api.parking_zones.getAll(),
      api.zone_holds.list(),
    ]);
    const day = todayKey();
    return zones
      .filter((zone) => zone.latitude != null && zone.longitude != null)
      .map((zone) => toLot(zone, heldOnDay(holds, zone.id, day)));
  },
};
