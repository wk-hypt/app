export interface Notification {
  id: string;
  student_id: string;
  title: string;
  body: string;
  is_read?: boolean;
  created_at: string;
}
