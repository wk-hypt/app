import { PenaltyStatus } from '../../models/penalties';

export interface penaltiesRequests {
  student_id?: string | null;
  issued_by_staff_id: string;
  qr_code_hash: string;
  reason: string;
  amount: number;
  status: PenaltyStatus;
  plate_number: string;
  issued_at?: string | null;
}
