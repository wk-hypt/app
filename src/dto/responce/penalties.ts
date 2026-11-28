import { PenaltyStatus } from '../../models/penalties';

export interface penaltiesResponce {
  id: string;
  student_id: string | null;
  issued_by_staff_id: string;
  qr_code_hash: string;
  reason: string;
  amount: number;
  status: PenaltyStatus;
  issued_at: string | null;
  plate_number: string;
}
