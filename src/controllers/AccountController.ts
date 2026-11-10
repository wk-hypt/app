import { Alert } from 'react-native';
import { studAccRequests } from '../dto/requests/studAccRequests';
import { AuthUser, Student, UserRole } from '../models/user';
import { api } from '../services/api';

export interface AuthSession {
  identifierId: string;
  userRole: UserRole;
  userData: AuthUser;
}

export const AccountController = {
  async fetchUserData(userId: string, password: string): Promise<AuthSession | null> {
    try {
      const studentData = await api.students.getById(userId, password);
      if (!studentData) return null;
      return {
        identifierId: studentData.student_id || userId,
        userRole: 'student',
        userData: {
          ...studentData,
          user_type: 'student',
        },
      };
    } catch (error) {
      console.error('Unexpected error in AccountController.fetchUserData:', error);
      throw error;
    }
  },

  confirmSignOut(onConfirm: () => void) {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of your account?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: onConfirm },
    ]);
  },

  async updateUserData(studentId: string, updates: studAccRequests): Promise<Student | null> {
    try {
      const rows = await api.students.update(studentId, updates);
      const updated = rows[0];
      if (!updated) {
        Alert.alert('Update failed', 'Please try again.');
        return null;
      }
      Alert.alert('Saved', 'Your student profile was updated.');
      return { ...updated, user_type: 'student' };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try again.';
      Alert.alert('Update failed', message);
      return null;
    }
  },
};