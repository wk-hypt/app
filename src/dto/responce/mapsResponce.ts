export interface mapsResponce {
  id: string;
  student_id: string;
  vehicle_id: string;
  zone_id: string;
  status: 'parked' | 'exited';
  parked_at: string;
  exited_at?: string | null;
  fee?: number | null;
}
