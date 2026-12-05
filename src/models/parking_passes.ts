export type PassStatus = 'Pending' | 'Approved & Active' | 'Rejected' | 'Expired' | 'Cancelled';
export type PassType = 'Monthly' | 'Yearly' | 'Semester';

export interface ParkingPasses {
  id: string;
  student_id: string;
  vehicle_id: string;
  pass_type: PassType;
  status: PassStatus;
  valid_from: string;
  valid_until: string;
  created_at?: string;
  hidden_from_staff?: boolean;
  hidden_from_student?: boolean;
}
