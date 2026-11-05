export interface AuditLog {
    id: string;
    staff_id: string;
    action: string;
    target_resource: string;
    details: string;
    timestamp: string;
}