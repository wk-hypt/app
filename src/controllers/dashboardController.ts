import { api } from '../services/api';

export async function recordAudit(staffId: string, action: string, target: string, details: string) {
  if (!staffId) return;
  try {
    await api.auditLogs.create({
      staff_id: staffId,
      action,
      target_resource: target,
      details,
    });
  } catch (error) {
    console.log(error);
  }
}
