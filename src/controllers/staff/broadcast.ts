import { BroadcastAlert } from '../../models/broadcast_alerts'
import { api } from '../../services/api'
import { recordAudit, requireStaff } from './access'

export const broadcastController = {
  async list() {
    return api.broadcastAlerts.getAll()
  },

  async send(staffId: string, title: string, message: string): Promise<BroadcastAlert> {
    const staff = await requireStaff(staffId)
    const alert = await api.broadcastAlerts.create({ issued_by_staff_id: staff.staff_id, title, message })
    await recordAudit(staff.staff_id, 'Broadcast sent', alert.id, `${title}: ${message}`)
    return { ...alert, created_at: alert.created_at ?? '' }
  },

  async update(id: string, title: string, message: string, staffId: string) {
    await requireStaff(staffId)
    const rows = await api.broadcastAlerts.update(id, { title, message })
    await recordAudit(staffId, 'Broadcast updated', id, `${title}: ${message}`)
    return rows
  },

  async remove(id: string, staffId: string) {
    await requireStaff(staffId)
    const removed = await api.broadcastAlerts.remove(id)
    await recordAudit(staffId, 'Broadcast deleted', id, 'Broadcast removed')
    return removed
  },
}
