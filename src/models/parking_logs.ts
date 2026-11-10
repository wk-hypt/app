export type ParkingLogStatus = 'parked' | 'exited';

export interface ParkingLog {
  id: string;
  student_id: string;
  vehicle_id: string;
  zone_id: string;
  status: ParkingLogStatus;
  parked_at: string;
  exited_at?: string | null;
  fee?: number | null;
}
