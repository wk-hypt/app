import { api } from '@/services/api'
import { Alert } from 'react-native'

export const AuthController = {
  async handleStudentAuthAction(studentId: string, pass: string, onSuccess: (user: any) => void) {
    if (!studentId) {
      Alert.alert('Error', 'Please enter your Student ID')
      return
    } else if (!pass) {
      Alert.alert('Error', 'Please enter your password.')
      return
    }

    try {
      const student = await api.students.getById(studentId.trim(), pass)
      if (student) {
        Alert.alert('Success', 'Logged in successfully!', [
          { text: 'OK', onPress: () => onSuccess({ ...student, user_type: 'student' }) }
        ])
      } else {
        Alert.alert('Login Failed', 'Invalid Student ID or Password.')
      }
    } catch (error: any) {
      console.log('Login error:', error)
      Alert.alert('Login Failed', 'Invalid Student ID or Password.')
    }
  },

  async handleStaffAuthAction(staffId: string, pass: string, onSuccess: (user: any) => void) {
    if (!staffId) {
      Alert.alert('Error', 'Please enter your Staff ID')
      return
    } else if (!pass) {
      Alert.alert('Error', 'Please enter your password.')
      return
    }

    try {
      const staff = await api.staff.getById(staffId.trim(), pass)
      if (staff) {
        Alert.alert('Success', 'Logged in successfully!', [
          { text: 'OK', onPress: () => onSuccess({ ...staff, user_type: 'staff' }) }
        ])
      } else {
        Alert.alert('Login Failed', 'Invalid Staff ID or Password.')
      }
    } catch (error: any) {
      console.log('Login error:', error)
      Alert.alert('Login Failed', 'Invalid Staff ID or Password.')
    }
  },

  async handleSignUp(studentId: string, email: string, pass: string, onSuccess: (user: any) => void) {
    if (!studentId) {
      Alert.alert('Error', 'Please enter your Student ID')
      return
    } else if (!pass) {
      Alert.alert('Error', 'Please enter your password.')
      return
    } else if (!email.trim() || !email.includes('@')) {
      Alert.alert('Error', 'Please enter a valid email.')
      return
    }

    try {
      const existingStudent = await api.students.checkExists(studentId.trim())
      
      if (existingStudent) {
        Alert.alert('Error', 'Student ID already exists. Please log in.')
        return
      }

      const newStudent = await api.students.create(studentId.trim(), pass, email.trim())
      try {
        await api.wallets.create({ student_id: newStudent.student_id, balance: 0 })
      } catch (walletError) {
        console.log(walletError)
      }
      Alert.alert('Success', 'Account created successfully! Please log in.', [
        { text: 'OK', onPress: () => onSuccess(newStudent) }
      ])
    } catch (error: any) {
      console.log('Sign Up error:', error)
      Alert.alert('Sign Up Failed', error.message || 'An error occurred during sign up.')
    }
  }
}