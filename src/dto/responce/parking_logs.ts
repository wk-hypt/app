export interface parking_logsResponce {
  id: string;
  student_id: string;
  vehicle_id: string;
  zone_id: string;
  status: string;
  parked_at: string | null;
  exited_at: string | null;
  fee: number | null;
}
