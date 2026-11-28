import { CampusParkingLot, occupancyLevel, ParkingZone } from '../../models/parking_zones';
import { api } from '../../services/api';

function toLot(zone: ParkingZone): CampusParkingLot {
  const total = Number(zone.total_slots) || 0;
  const occupied = Number(zone.occupied_slots) || 0;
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
  occupancyLevel,

  async loadAllZonesWithAvailability(): Promise<CampusParkingLot[]> {
    const zones = await api.parking_zones.getAll();
    return zones.filter((zone) => zone.latitude != null && zone.longitude != null).map(toLot);
  },
};
