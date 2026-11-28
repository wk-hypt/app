import { TransactionStatus, TransactionType } from '../../models/transactions';

export interface transactionsResponce {
  id: string;
  wallet_id: string;
  amount: number;
  type: TransactionType;
  status: TransactionStatus;
  created_at: string | null;
  reference_id: string | null;
  pass_id: string | null;
  penalty_id: string | null;
  parking_log_id: string | null;
}
