import { api } from '@/services/api'
import { supabase } from '../../lib/supabase'
import { showToast } from '../component/Toast'

export const AuthController = {
  async handleLogin(identifier: string, pass: string, role: 'student' | 'staff', onSuccess: (user: any, role: 'student' | 'staff') => void) {
    const id = identifier.trim()
    if (!id) {
      showToast(role === 'staff' ? 'Enter a staff ID or staff email.' : 'Enter a student ID or student email.', 'error')
      return
    }
    if (!pass) {
      showToast('Please enter your password.', 'error')
      return
    }

    try {
      if (role === 'student') {
        const student = id.includes('@')
          ? await api.students.findByEmail(id)
          : await api.students.getById(id, pass)
        const matched = student && (id.includes('@') ? student.password === pass : true)
        if (matched && student) {
          await onSuccess({ ...student, user_type: 'student' }, 'student')
          return
        }
        showToast('Invalid student ID or password.', 'error')
        return
      }

      const staff = id.includes('@')
        ? await api.staff.findByEmail(id)
        : await api.staff.getById(id, pass)
      const matched = staff && (id.includes('@') ? staff.password === pass : true)
      if (matched && staff) {
        await onSuccess({ ...staff, user_type: 'staff' }, 'staff')
        return
      }
      showToast('Invalid staff ID or password.', 'error')
    } catch (error: any) {
      console.log('Login error:', error)
      showToast(role === 'staff' ? 'Invalid staff ID or password.' : 'Invalid student ID or password.', 'error')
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
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: true,
        },
      })
      if (error) throw error
      showToast('A code was sent to that email.')
      return true
    } catch (error: any) {
      showToast(error.message || 'Could not send a code.', 'error')
      return false
    }
  },

  async confirmPasswordReset(email: string, code: string, nextPassword: string) {
    if (nextPassword.trim().length < 4) {
      showToast('Enter a new password of at least 4 characters.', 'error')
      return false
    }
    if (!code.trim()) {
      showToast('Enter the code from your email.', 'error')
      return false
    }
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: 'email',
      })
      if (error) throw error
      await supabase.auth.signOut()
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
      showToast('Account created. Sign in with your new password.')
      onSuccess(newStudent)
    } catch (error: any) {
      console.log('Sign Up error:', error)
      showToast(error.message || 'Sign up failed.', 'error')
    }
  }
}