import { api } from '@/services/api'
import { Alert } from 'react-native'
import { consumeResetCode, issueResetCode } from '../services/resetCode'

export const AuthController = {
  async handleLogin(identifier: string, pass: string, onSuccess: (user: any, role: 'student' | 'staff') => void) {
    const id = identifier.trim()
    if (!id) {
      Alert.alert('Error', 'Enter a student ID, staff ID, or account email.')
      return
    }
    if (!pass) {
      Alert.alert('Error', 'Please enter your password.')
      return
    }

    try {
      if (id.includes('@')) {
        const student = await api.students.findByEmail(id)
        if (student && student.password === pass) {
          Alert.alert('Success', 'Logged in successfully!', [
            { text: 'OK', onPress: () => onSuccess({ ...student, user_type: 'student' }, 'student') },
          ])
          return
        }
        const staff = await api.staff.findByEmail(id)
        if (staff && staff.password === pass) {
          Alert.alert('Success', 'Logged in successfully!', [
            { text: 'OK', onPress: () => onSuccess({ ...staff, user_type: 'staff' }, 'staff') },
          ])
          return
        }
        Alert.alert('Login Failed', 'Invalid email or password.')
        return
      }

      const student = await api.students.getById(id, pass)
      if (student) {
        Alert.alert('Success', 'Logged in successfully!', [
          { text: 'OK', onPress: () => onSuccess({ ...student, user_type: 'student' }, 'student') },
        ])
        return
      }
      const staff = await api.staff.getById(id, pass)
      if (staff) {
        Alert.alert('Success', 'Logged in successfully!', [
          { text: 'OK', onPress: () => onSuccess({ ...staff, user_type: 'staff' }, 'staff') },
        ])
        return
      }
      Alert.alert('Login Failed', 'Invalid ID or password.')
    } catch (error: any) {
      console.log('Login error:', error)
      Alert.alert('Login Failed', 'Invalid ID or password.')
    }
  },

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

  async requestPasswordReset(email: string) {
    if (!email.trim() || !email.includes('@')) {
      Alert.alert('Email', 'Enter the email on the student account.')
      return false
    }
    try {
      const student = await api.students.findByEmail(email)
      if (!student) {
        Alert.alert('Email not found', 'Use the email saved on the student account.')
        return false
      }
      const code = await issueResetCode(email)
      Alert.alert('Reset code', `Code for ${email.trim()}: ${code}. It expires in 5 minutes.`)
      return true
    } catch (error: any) {
      Alert.alert('Could not create a code', error.message || 'Please try again.')
      return false
    }
  },

  async confirmPasswordReset(email: string, code: string, nextPassword: string) {
    if (nextPassword.trim().length < 4) {
      Alert.alert('Password', 'Enter a new password of at least 4 characters.')
      return false
    }
    try {
      await consumeResetCode(email, code)
      const student = await api.students.findByEmail(email)
      if (!student) throw new Error('Student account not found.')
      await api.students.update(student.student_id, {
        full_name: student.full_name,
        email: student.email || email.trim(),
        programme: student.programme || '',
        password: nextPassword.trim(),
      })
      Alert.alert('Password updated', 'Sign in with the new password.')
      return true
    } catch (error: any) {
      Alert.alert('Reset failed', error.message || 'Please try again.')
      return false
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