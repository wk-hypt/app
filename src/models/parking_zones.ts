import { ImageSource } from 'expo-image';

const arena = require('../../assets/images/arena_parking.png');
const blockK = require('../../assets/images/k_parking.png');
const blockPa = require('../../assets/images/pa_parking.png');
const blockR = require('../../assets/images/r_parking.png');
const blockSg = require('../../assets/images/sg_parking.png');
const citc = require('../../assets/images/citc_parking.png');
const dkabf = require('../../assets/images/abf_parking.png');
const sportComplex = require('../../assets/images/sport_complex.png');
const fallback = require('../../assets/images/logo(horizontal).png');

const byZoneId: Record<string, ImageSource> = {
  'arena-1': arena,
  'arena-3': arena,
  'arena-4': arena,
  'arena-5': arena,
  'west-k': blockK,
  'vip-block-pa': blockPa,
  'vip-block-r': blockR,
  'east-sg': blockSg,
  'vip-citc': citc,
  'east-dk-abf': dkabf,
  'sports-complex': sportComplex,
};

export function zonePhoto(zoneId: string, photoUrl?: string | null): ImageSource {
  if (photoUrl) return { uri: photoUrl };
  return byZoneId[zoneId] ?? fallback;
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
  