export interface audit_logsRequests {
  staff_id: string;
  action: string;
  target_resource?: string | null;
  details?: string | null;
}
