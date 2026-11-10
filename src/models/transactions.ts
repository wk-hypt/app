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

export const PARKING_FEE_WITH_PASS_PER_DAY = 2;
export const PARKING_FEE_WITHOUT_PASS_HOURLY = 2;
export const PARKING_FEE_WITHOUT_PASS_MAX_DAILY = 8;
export const PASS_FEE = 15;
export const UNREGISTERED_PENALTY = 30;