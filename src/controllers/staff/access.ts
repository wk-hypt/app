import { api } from '../../services/api'

export async function requireStaff(staffId: string) {
  try {
    return await api.staff.getByStaffId(staffId)
  } catch {
    throw new Error('The signed-in account must be a staff member.')
  }
}

export async function recordAudit(staffId: string, action: string, target: string, details: string) {
  const staff = await requireStaff(staffId)
  await api.auditLogs.create({
    staff_id: staff.staff_id,
    action,
    target_resource: target,
    details,
  })
}
