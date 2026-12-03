import { heldOnDay, todayKey } from '../../rules/zoneHolds'
import { api } from '../../services/api'
import { settleExpiredPasses } from '../student/pass'

export const dashboardController = {
  async load() {
    const [storedZones, holds, pending, recentPasses, notices, approvedPasses] = await Promise.all([
      api.parking_zones.getAll(),
      api.zone_holds.list(),
      api.parking_passes.getByStatus('Pending'),
      api.parking_passes.getRecent(5),
      api.broadcastAlerts.getAll(),
      api.parking_passes.getByStatus('Approved & Active'),
    ])
    const day = todayKey()
    const zones = storedZones.map((zone) => ({
      ...zone,
      occupied_slots: (Number(zone.occupied_slots) || 0) + heldOnDay(holds, zone.id, day),
    }))
    const settledPasses = await settleExpiredPasses(approvedPasses)
    const totalCapacity = zones.reduce((sum, zone) => sum + (Number(zone.total_slots) || 0), 0)
    const occupiedSlots = zones.reduce((sum, zone) => sum + (Number(zone.occupied_slots) || 0), 0)
    const activePasses = settledPasses.filter((pass) => pass.status === 'Approved & Active')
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
        parkedAt: log.parked_at,
      }
    }))
  },
}
