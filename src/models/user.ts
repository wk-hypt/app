export type UserRole = 'student' | 'staff';

export interface Student {
  user_type: 'student';
  student_id: string;
  full_name: string;
  programme?: string;
  email?: string;
  password?: string;
  created_at?: string;
}

export interface Staff {
  user_type: 'staff';
  staff_id: string;
  full_name?: string;
  department?: string;
  email?: string;
  password?: string;
  on_duty?: boolean;
  created_at?: string;
}

export type AuthUser = Student | Staff;
