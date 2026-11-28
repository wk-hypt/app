export interface audit_logsResponce {
  id: string;
  staff_id: string;
  action: string;
  target_resource: string | null;
  details: string | null;
  timestamp: string | null;
}
