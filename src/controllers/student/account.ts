import { Alert } from 'react-native';
import { showToast } from '../../component/Toast';
import { studentsRequests } from '../../dto/requests/students';
import { Student } from '../../models/user';
import { api } from '../../services/api';

export const AccountController = {
  confirmSignOut(onConfirm: () => void) {
    Alert.alert('Sign out', 'Sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: onConfirm },
    ]);
  },

  async updateUserData(studentId: string, updates: Partial<studentsRequests>): Promise<Student | null> {
    try {
      const rows = await api.students.update(studentId, updates);
      const updated = rows[0];
      if (!updated) {
        showToast('Could not update your profile.', 'error');
        return null;
      }
      showToast('Saved.');
      return {
        ...updated,
        programme: updated.programme ?? undefined,
        created_at: updated.created_at ?? undefined,
        user_type: 'student',
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try again.';
      showToast(message, 'error');
      return null;
    }
  },
};