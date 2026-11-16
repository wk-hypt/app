export interface Transaction {
    id: string;
    wallet_id: string;
    type: TransactionType;
    amount: number;
    status: TransactionStatus;
    created_at: string;
    reference_id: string;
    pass_id: string;
    parking_log_id: string;
    penalty_id: string;
}

export type TransactionType = 'topup' | 'pass_fee' | 'penalty_fine' | 'parking';
export type TransactionStatus = 'pending' | 'completed' | 'failed';