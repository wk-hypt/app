import { PenaltyStatus } from '../../models/penalties';

export interface dashboardResponce {
  id: string;
  student_id: string;
  issued_by_staff_id: string;
  qr_code_hash: string;
  reason: string;
  amount: number;
  status: PenaltyStatus;
  issued_at: string;
  plate_number: string;
}

export interface dashboardBroadcastResponce {
  id: string;
  issued_by_staff_id: string;
  title: string;
  message: string;
  created_at: string;
}
