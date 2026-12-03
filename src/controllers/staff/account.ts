import { staffRequests } from '../../dto/requests/staff'
import { Staff } from '../../models/user'
import { api } from '../../services/api'
import { recordAudit, requireStaff } from './access'

export const accountController = {
  async updateProfile(staff: Staff, updates: Partial<staffRequests>): Promise<Staff> {
    await requireStaff(staff.staff_id)
    const rows = await api.staff.update(staff.staff_id, updates)
    const saved = rows[0]
    await recordAudit(staff.staff_id, 'Staff profile updated', staff.staff_id, updates.full_name || staff.full_name || staff.staff_id)
    return {
      ...staff,
      full_name: saved?.full_name || updates.full_name,
      email: saved?.email || updates.email,
      department: saved?.department || updates.department || undefined,
      user_type: 'staff',
    }
  },

  async metrics(staffId: string) {
    const [pending, recent] = await Promise.all([
      api.parking_passes.getByStatus('Pending'),
      api.parking_passes.getRecent(20),
    ])
    return {
      staffId,
      pendingTaskCount: pending.length,
      approvalsToday: recent.filter((pass) => pass.status === 'Approved & Active').length,
      overridesCount: recent.filter((pass) => pass.status === 'Rejected').length,
    }
  },

  setDuty(staff: Staff, onDuty: boolean): Staff {
    return { ...staff, on_duty: onDuty, user_type: 'staff' }
  },

  async removeStudent(studentId: string, staffId: string) {
    await requireStaff(staffId)
    const student = await api.students.checkExists(studentId.trim())
    if (!student) throw new Error('Student ID not found.')
    const removed = await api.students.remove(studentId.trim())
    await recordAudit(staffId, 'Student deactivated', studentId.trim(), student.full_name || studentId.trim())
    return removed
  },
}
