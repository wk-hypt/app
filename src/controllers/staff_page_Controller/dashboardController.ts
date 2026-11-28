import { api } from '../../services/api';

export async function recordAudit(staffId: string, action: string, target: string, details: string) {
  let staff;
  try {
    staff = await api.staff.getByStaffId(staffId);
  } catch {
    throw new Error('The signed-in account must be a staff member.');
  }
  await api.auditLogs.create({
    staff_id: staff.staff_id,
    action,
    target_resource: target,
    details,
  });
}
