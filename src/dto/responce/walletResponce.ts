import { TransactionStatus, TransactionType } from '../../models/transactions';

export interface walletResponce {
  id: string;
  student_id: string;
  balance: number;
  updated_at?: string;
}

export interface walletTransactionResponce {
  id: string;
  wallet_id: string;
  amount: number;
  type: TransactionType;
  status: TransactionStatus;
  reference_id?: string | null;
  created_at?: string;
}
