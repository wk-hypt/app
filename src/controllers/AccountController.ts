import { Alert } from 'react-native'
import { api } from '../services/api'

export const AccountController = {
  // Business logic to fetch user profile from either students or staff table
  async fetchUserData(userId: string, password: string) {
    try {
      try {
        const studentData = await api.students.getById(userId, password)
        if (studentData) {
          return {
            identifierId: studentData.student_id || '',
            userRole: 'student' as const,
          }
        }
      } catch (e) {
        console.log(e);
      }

      try {
        const staffData = await api.staff.getById(userId)
        if (staffData) {
          return {
            identifierId: staffData.staff_id || '',
            userRole: 'staff' as const,
          }
        }
      } catch (e) {
        console.log(e);
      }

      return { identifierId: '', userRole: 'student' as const }
    } catch (error: any) {
      Alert.alert('Error', error.message)
      return null
    }
  }
}