import { Alert } from 'react-native';
import { api } from '../services/api';
import { AuthUser, UserRole } from '../types/user';

export interface AuthSession {
  identifierId: string;
  userRole: UserRole;
  userData: AuthUser;
}

export const AccountController = {
  async fetchUserData(userId: string, password: string): Promise<AuthSession | null> {
    try {
      // 1. Check Students Table
      try {
        const studentData = await api.students.getById(userId, password);
        if (studentData) {
          return {
            identifierId: studentData.student_id || userId,
            userRole: 'student',
            userData: {
              ...studentData,
              user_type: 'student',
            } as AuthUser,
          };
        }
      } catch (studentErr) {
        // Suppress expected Supabase "no rows returned" error to check staff table next
        console.log('User not found in students table, checking staff table...');
      }

      // 2. Check Staff Table
      try {
        const staffData = await api.staff.getById(userId, password);
        if (staffData) {
          return {
            identifierId: staffData.staff_id || userId,
            userRole: 'staff',
            userData: {
              ...staffData,
              user_type: 'staff',
            } as AuthUser,
          };
        }
      } catch (staffErr) {
        console.log('User not found in staff table.');
      }

      // 3. If neither table matched, alert the user and return null
      Alert.alert('Login Failed', 'Invalid ID or password. Please check your credentials.');
      return null;

    } catch (error: any) {
      console.error('Unexpected error in AccountController.fetchUserData:', error);
      Alert.alert('Error', error.message || 'An unexpected error occurred during login.');
      return null;
    }
  }
};