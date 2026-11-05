export interface Notification{
    id: string;
    recipient_id: string;
    recipient_type: RecipientType;
    title: string;
    body: string;
    is_read?: boolean;
    created_at: string;
}
export type RecipientType = 'student' | 'staff';