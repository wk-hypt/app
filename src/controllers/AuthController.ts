import { api } from '@/services/api'
import { Alert } from 'react-native'
import { showToast } from '../component/Toast'
import { consumeResetCode, issueResetCode } from '../services/resetCode'

export const AuthController = {
  async handleLogin(identifier: string, pass: string, onSuccess: (user: any, role: 'student' | 'staff') => void) {
    const id = identifier.trim()
    if (!id) {
      showToast('Enter a student ID, staff ID, or account email.', 'error')
      return
    }
    if (!pass) {
      showToast('Please enter your password.', 'error')
      return
    }

    try {
      if (id.includes('@')) {
        const student = await api.students.findByEmail(id)
        if (student && student.password === pass) {
          await onSuccess({ ...student, user_type: 'student' }, 'student')
          return
        }
        const staff = await api.staff.findByEmail(id)
        if (staff && staff.password === pass) {
          await onSuccess({ ...staff, user_type: 'staff' }, 'staff')
          return
        }
        showToast('Invalid email or password.', 'error')
        return
      }

      const student = await api.students.getById(id, pass)
      if (student) {
        await onSuccess({ ...student, user_type: 'student' }, 'student')
        return
      }
      const staff = await api.staff.getById(id, pass)
      if (staff) {
        await onSuccess({ ...staff, user_type: 'staff' }, 'staff')
        return
      }
      showToast('Invalid ID or password.', 'error')
    } catch (error: any) {
      console.log('Login error:', error)
      showToast('Invalid ID or password.', 'error')
    }
  },

  async handleStudentAuthAction(studentId: string, pass: string, onSuccess: (user: any) => void) {
    if (!studentId) {
      showToast('Please enter your Student ID.', 'error')
      return
    } else if (!pass) {
      showToast('Please enter your password.', 'error')
      return
    }

    try {
      const student = await api.students.getById(studentId.trim(), pass)
      if (student) {
        await onSuccess({ ...student, user_type: 'student' })
      } else {
        showToast('Invalid Student ID or password.', 'error')
      }
    } catch (error: any) {
      console.log('Login error:', error)
      showToast('Invalid Student ID or password.', 'error')
    }
  },

  async handleStaffAuthAction(staffId: string, pass: string, onSuccess: (user: any) => void) {
    if (!staffId) {
      showToast('Please enter your Staff ID.', 'error')
      return
    } else if (!pass) {
      showToast('Please enter your password.', 'error')
      return
    }

    try {
      const staff = await api.staff.getById(staffId.trim(), pass)
      if (staff) {
        await onSuccess({ ...staff, user_type: 'staff' })
      } else {
        showToast('Invalid Staff ID or password.', 'error')
      }
    } catch (error: any) {
      console.log('Login error:', error)
      showToast('Invalid Staff ID or password.', 'error')
    }
  },

  async requestPasswordReset(email: string) {
    if (!email.trim() || !email.includes('@')) {
      showToast('Enter the email on the student account.', 'error')
      return false
    }
    try {
      const student = await api.students.findByEmail(email)
      if (!student) {
        showToast('Use the email saved on the student account.', 'error')
        return false
      }
      const code = await issueResetCode(email)
      Alert.alert('Reset code', `Code for ${email.trim()}: ${code}. It expires in 5 minutes.`)
      return true
    } catch (error: any) {
      showToast(error.message || 'Could not create a code.', 'error')
      return false
    }
  },

  async confirmPasswordReset(email: string, code: string, nextPassword: string) {
    if (nextPassword.trim().length < 4) {
      showToast('Enter a new password of at least 4 characters.', 'error')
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
      showToast('Password updated. Sign in with the new password.')
      return true
    } catch (error: any) {
      showToast(error.message || 'Reset failed.', 'error')
      return false
    }
  },

  async handleSignUp(studentId: string, email: string, pass: string, onSuccess: (user: any) => void) {
    if (!studentId) {
      showToast('Please enter your Student ID.', 'error')
      return
    } else if (!pass) {
      showToast('Please enter your password.', 'error')
      return
    } else if (!email.trim() || !email.includes('@')) {
      showToast('Please enter a valid email.', 'error')
      return
    }

    try {
      const existingStudent = await api.students.checkExists(studentId.trim())
      
      if (existingStudent) {
        showToast('Student ID already exists. Please log in.', 'error')
        return
      }

      const newStudent = await api.students.create(studentId.trim(), pass, email.trim())
      try {
        await api.wallets.create({ student_id: newStudent.student_id, balance: 0 })
      } catch (walletError) {
        console.log(walletError)
      }
      showToast('Account created. Sign in with your new password.')
      onSuccess(newStudent)
    } catch (error: any) {
      console.log('Sign Up error:', error)
      showToast(error.message || 'Sign up failed.', 'error')
    }
  }
}