import { ImageSource } from 'expo-image';

const fallback = require('../../assets/images/logo(horizontal).png');

export function zonePhoto(_zoneId: string, photoUrl?: string | null): ImageSource {
  if (photoUrl) return { uri: photoUrl };
  return fallback;
}

export interface ParkingZone{
    id: string,
    zone_name: string,
    total_slots: number;
    occupied_slots: number;
    latitude: number;
    longitude: number;
    status: string;
    photo_url?: string | null;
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
  
  export const ZONE_STATUSES = ['Open', 'Under Maintenance', 'Closed'] as const;

  export function assertZoneStatus(status: string) {
    if (!ZONE_STATUSES.includes(status as (typeof ZONE_STATUSES)[number])) {
      throw new Error('Status must be Open, Under Maintenance, or Closed.');
    }
  }

  export function markerForZone(status: string | undefined, available: number, total: number) {
    if (status === 'Under Maintenance' || status === 'Closed') {
      return { color: '#64748B', label: status };
    }
    const level = occupancyLevel(available, total);
    return { color: occupancyColor(level), label: occupancyLabel(level) };
  }

  export function occupancyLabel(level: OccupancyLevel) {
    return {
      green: 'Below 80% full',
      yellow: '80% to under 90% full',
      red: '90% or more, or no slots left',
      unknown: 'No live count yet',
    }[level];
  }
  