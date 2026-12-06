import { heldOnDay, todayKey } from '../../rules/zoneHolds'
import { api } from '../../services/api'
import { settleExpiredPasses } from '../student/pass'
import { passController, PendingPassView } from './pass'

export type DashboardActivity = {
  id: string
  label: 'Pending' | 'Approved' | 'Rejected' | 'Cancelled'
  detail: string
  at?: string
}

function activityFrom(item: PendingPassView): DashboardActivity {
  const label = item.pass.status === 'Approved & Active' ? 'Approved' : item.pass.status === 'Rejected' ? 'Rejected' : item.pass.status === 'Cancelled' ? 'Cancelled' : 'Pending'
  return {
    id: item.pass.id,
    label,
    detail: [item.studentName, item.plateNumber, item.pass.pass_type].filter(Boolean).join(' · '),
    at: item.pass.created_at,
  }
}

export const dashboardController = {
  async load() {
    const [storedZones, holds, pending, approvedRows, rejectedRows, cancelledRows, notices] = await Promise.all([
      api.parking_zones.getAll(),
      api.zone_holds.list(),
      passController.pending(),
      api.parking_passes.getByStatus('Approved & Active'),
      api.parking_passes.getByStatus('Rejected'),
      api.parking_passes.getByStatus('Cancelled'),
      api.broadcastAlerts.getAll(),
    ])
    const day = todayKey()
    const zones = storedZones.map((zone) => ({
      ...zone,
      occupied_slots: (Number(zone.occupied_slots) || 0) + heldOnDay(holds, zone.id, day),
    }))
    const settledPasses = await settleExpiredPasses(approvedRows)
    const totalCapacity = zones.reduce((sum, zone) => sum + (Number(zone.total_slots) || 0), 0)
    const occupiedSlots = zones.reduce((sum, zone) => sum + (Number(zone.occupied_slots) || 0), 0)
    const activePasses = settledPasses.filter((pass) => pass.status === 'Approved & Active')
    const [approved, rejected, cancelled] = await Promise.all([
      Promise.all(approvedRows.filter((pass) => !pass.hidden_from_staff).map((pass) => passController.toView(pass))),
      Promise.all(rejectedRows.filter((pass) => !pass.hidden_from_staff).map((pass) => passController.toView(pass))),
      Promise.all(cancelledRows.filter((pass) => !pass.hidden_from_staff).map((pass) => passController.toView(pass))),
    ])
    const recentPasses = [...pending, ...approved, ...rejected, ...cancelled]
      .sort((a, b) => new Date(b.pass.created_at || 0).getTime() - new Date(a.pass.created_at || 0).getTime())
      .slice(0, 5)
      .map(activityFrom)
    return {
      totalCapacity,
      occupiedSlots,
      pendingApprovals: pending.length,
      activePasses: activePasses.length,
      occupancyRate: totalCapacity > 0 ? Math.round((occupiedSlots / totalCapacity) * 100) : 0,
      recentPasses,
      notices,
      zones,
    }
  },

  async currentSessions() {
    const [logs, zones] = await Promise.all([
      api.parking_logs.listParked(),
      api.parking_zones.getAll(),
    ])
    return Promise.all(logs.map(async (log) => {
      const car = await api.vehicles.getById(log.vehicle_id).catch(() => null)
      const zone = zones.find((item) => item.id === log.zone_id)
      return {
        id: log.id,
        plate: car?.plate_number || 'Unknown plate',
        zone: zone?.zone_name || log.zone_id,
        zoneId: log.zone_id,
        parkedAt: log.parked_at,
      }
    }))
  },
}
