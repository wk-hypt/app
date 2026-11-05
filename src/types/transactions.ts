export interface Transaction {
    id: string;
    wallet_id: string;
    amount: number;
    type: TransactionType;
    reference_id: string;
    status: TransactionStatus;
    created_at: string;
}

export type TransactionType = 'topup' | 'pass_fee' | 'penalty_fine' | 'parking';
export type TransactionStatus = 'pending' | 'completed' | 'failed';