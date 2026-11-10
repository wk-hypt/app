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

export interface dashboardNoticeResponce {
  id: string;
  student_id: string;
  title: string;
  body: string;
  is_read?: boolean;
  created_at: string;
}

export interface dashboardBroadcastResponce {
  id: string;
  issued_by_staff_id: string;
  title: string;
  message: string;
  created_at: string;
}
