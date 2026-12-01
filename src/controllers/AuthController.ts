import { emailError, limitError, passwordError } from '@/rules/fields'
import { api } from '@/services/api'
import { isPasswordHash, passwordsMatch } from '@/services/password'
import { Staff, Student } from '@/models/user'
import { supabase } from '../../lib/supabase'
import { showToast } from '../component/Toast'

async function studentForLogin(id: string, pass: string): Promise<Student | null> {
  const student = id.includes('@') ? await api.students.findByEmail(id) : await api.students.checkExists(id)
  if (!student || !(await passwordsMatch(student.password, pass))) return null
  if (student.password && !isPasswordHash(student.password)) {
    await api.students.update(student.student_id, { password: pass })
  }
  return { ...student, user_type: 'student', password: undefined }
}

async function staffForLogin(id: string, pass: string): Promise<Staff | null> {
  const staff = id.includes('@')
    ? await api.staff.findByEmail(id)
    : await api.staff.getByStaffId(id).catch(() => null)
  if (!staff || !(await passwordsMatch(staff.password, pass))) return null
  if (staff.password && !isPasswordHash(staff.password)) {
    await api.staff.update(staff.staff_id, { password: pass })
  }
  return { ...staff, user_type: 'staff', password: undefined }
}

export const AuthController = {
  async handleLogin(identifier: string, pass: string, role: 'student' | 'staff', onSuccess: (user: any, role: 'student' | 'staff') => void) {
    const id = identifier.trim()
    if (!id) {
      showToast(role === 'staff' ? 'Enter a staff ID that starts with ADMIN.' : 'Enter your 7-digit student ID.', 'error')
      return
    }
    const idProblem = limitError(role === 'staff' ? 'staffId' : 'studentId', id)
    if (idProblem) {
      showToast(idProblem, 'error')
      return
    }
    const passProblem = passwordError(pass)
    if (passProblem) {
      showToast(passProblem, 'error')
      return
    }
    if (!pass) {
      showToast('Please enter your password.', 'error')
      return
    }

    try {
      const user = role === 'staff' ? await staffForLogin(id, pass) : await studentForLogin(id, pass)
      if (!user) {
        showToast(role === 'staff' ? 'Invalid staff ID or password.' : 'Invalid student ID or password.', 'error')
        return
      }
      await onSuccess(user, role)
    } catch (error: any) {
      console.log('Login error:', error)
      const fallback = role === 'staff' ? 'Invalid staff ID or password.' : 'Invalid student ID or password.'
      showToast(error.message || fallback, 'error')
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
      const student = await studentForLogin(studentId.trim(), pass)
      if (!student) {
        showToast('Invalid Student ID or password.', 'error')
        return
      }
      await onSuccess(student)
    } catch (error: any) {
      console.log('Login error:', error)
      showToast(error.message || 'Invalid Student ID or password.', 'error')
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
      const staff = await staffForLogin(staffId.trim(), pass)
      if (!staff) {
        showToast('Invalid Staff ID or password.', 'error')
        return
      }
      await onSuccess(staff)
    } catch (error: any) {
      console.log('Login error:', error)
      showToast(error.message || 'Invalid Staff ID or password.', 'error')
    }
  },

  async requestPasswordReset(email: string) {
    if (emailError(email)) {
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
    if (passwordError(nextPassword)) {
      showToast('Enter a new password of at least 4 characters.', 'error')
      return false
    }
    if (!/^\d{6}$/.test(code.trim())) {
      showToast('Code must be 6 digits.', 'error')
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
      await api.students.update(student.student_id, { password: nextPassword.trim() })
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
    }
    const idProblem = limitError('studentId', studentId)
    if (idProblem) {
      showToast(idProblem, 'error')
      return
    }
    if (!pass) {
      showToast('Please enter your password.', 'error')
      return
    }
    if (passwordError(pass)) {
      showToast(passwordError(pass) ?? 'Password must be 4 to 32 characters.', 'error')
      return
    }
    if (emailError(email)) {
      showToast(emailError(email) ?? 'Please enter a valid email.', 'error')
      return
    }

    try {
      const [existingId, existingEmail] = await Promise.all([
        api.students.checkExists(studentId.trim()),
        api.students.findByEmail(email.trim()),
      ])
      if (existingId || existingEmail) {
        showToast('Student ID or email already exists. Please log in.', 'error')
        return
      }
      const created = await api.students.create(studentId.trim(), pass, email.trim())
      showToast('Account created. Sign in with your new password.')
      onSuccess({ ...created, user_type: 'student' })
    } catch (error: any) {
      console.log('Sign Up error:', error)
      showToast(error.message || 'Sign up failed.', 'error')
    }
  }
}