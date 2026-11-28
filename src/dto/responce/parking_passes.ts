import { PassStatus, PassType } from '../../models/parking_passes';

export interface parking_passesResponce {
  id: string;
  student_id: string;
  vehicle_id: string;
  pass_type: PassType;
  status: PassStatus;
  valid_from: string;
  valid_until: string;
  created_at: string | null;
}
