import { TransactionStatus, TransactionType } from '../../models/transactions';

export interface walletRequests {
  balance: number;
}

export interface walletTransactionRequests {
  amount?: number;
  type?: TransactionType;
  status?: TransactionStatus;
  reference_id?: string | null;
}
