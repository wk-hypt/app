export interface ParkingZone{
    id: string,
    zone_name: string,
    total_slots: number;
    occupied_slots: number;
    latitude: number;
    longitude: number;
    status: string;
    updated_at?: string;
}

export interface SelectedParkingZone extends ParkingZone{
    availableSlot: number
}


export interface CampusParkingLot extends SelectedParkingZone {
    area: string;
  }
  
  export const CAMPUS_CENTER = {
    latitude: 3.2144,
    longitude: 101.7288,
  };
  
  export type OccupancyLevel = 'green' | 'yellow' | 'red' | 'unknown';
  
  export function occupancyLevel(available: number, total: number): OccupancyLevel {
    if (!total) return 'unknown';
    const usedPercent = ((total - available) / total) * 100;
    if (available <= 0 || usedPercent >= 90) return 'red';
    if (usedPercent >= 80) return 'yellow';
    return 'green';
  }
  
  export function occupancyColor(level: OccupancyLevel) {
    return {
      green: '#16A34A',
      yellow: '#F59E0B',
      red: '#DC2626',
      unknown: '#64748B',
    }[level];
  }
  
  export function occupancyLabel(level: OccupancyLevel) {
    return {
      green: 'Lots of spots',
      yellow: '70%-90% full',
      red: 'Completely full',
      unknown: 'No live count yet',
    }[level];
  }
  