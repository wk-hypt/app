import { PickedPhoto, uploadZonePhoto } from '../../../lib/storage'
import { dateError } from '../../rules/fields'
import { assertZoneStatus } from '../../models/parking_zones'
import { dayLabel, firstClosedDay, heldOnDay, peakHeld, tightestFree, todayKey } from '../../rules/zoneHolds'
import { api } from '../../services/api'
import { recordAudit, requireStaff } from './access'

export interface ZoneOccupancy {
  id: string
  name: string
  totalSlots: number
  occupiedSlots: number
  heldSlots: number
  availableSlots: number
  latitude?: number
  longitude?: number
  status: string
  photoUrl?: string | null
}

export const zoneController = {
  async overview(): Promise<ZoneOccupancy[]> {
    const [zones, holds] = await Promise.all([
      api.parking_zones.getAll(),
      api.zone_holds.list(),
    ])
    const day = todayKey()
    return zones.map((zone) => {
      const totalSlots = Number(zone.total_slots) || 0
      const occupiedSlots = Number(zone.occupied_slots) || 0
      const heldSlots = heldOnDay(holds, zone.id, day)
      return {
        id: zone.id,
        name: zone.zone_name,
        totalSlots,
        occupiedSlots,
        heldSlots,
        availableSlots: Math.max(0, totalSlots - occupiedSlots - heldSlots),
        latitude: zone.latitude,
        longitude: zone.longitude,
        status: zone.status,
        photoUrl: zone.photo_url,
      }
    })
  },

  async create(zone: { id: string; zone_name: string; total_slots: number; latitude: number; longitude: number; photo?: PickedPhoto }, staffId: string) {
    await requireStaff(staffId)
    const id = zone.id.trim()
    const zoneName = zone.zone_name.trim()
    const slots = Number(zone.total_slots)
    const latitude = Number(zone.latitude)
    const longitude = Number(zone.longitude)
    if (!id || !zoneName) throw new Error('Zone ID and name are required.')
    if (!Number.isInteger(slots) || slots < 1) throw new Error('Slots must be a whole number of at least 1.')
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new Error('Latitude must be between -90 and 90.')
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new Error('Longitude must be between -180 and 180.')
    const photoUrl = zone.photo?.uri ? await uploadZonePhoto(id, zone.photo) : null
    const created = await api.parking_zones.create({ id, zone_name: zoneName, total_slots: slots, latitude, longitude, status: 'Open', photo_url: photoUrl })
    await recordAudit(staffId, 'Zone created', created.id, `${zoneName}, ${slots} slots`)
    return created
  },

  async update(zoneId: string, updates: { zone_name?: string; total_slots?: number; status?: string; photo?: PickedPhoto }, staffId: string) {
    await requireStaff(staffId)
    if (updates.zone_name != null && !updates.zone_name.trim()) throw new Error('Enter a zone name.')
    if (updates.total_slots != null) {
      const slots = Number(updates.total_slots)
      if (!Number.isInteger(slots) || slots < 1) throw new Error('Slots must be a whole number of at least 1.')
      const [current, holds] = await Promise.all([
        api.parking_zones.getById(zoneId),
        api.zone_holds.forZone(zoneId),
      ])
      const occupied = Number(current.occupied_slots || 0)
      const reserved = Math.max(occupied, peakHeld(holds))
      if (slots < reserved) throw new Error(`Capacity cannot be below the ${reserved} occupied slots.`)
    }
    if (updates.status) assertZoneStatus(updates.status)
    const replacingPhoto = Boolean(updates.photo?.base64) || Boolean(updates.photo?.uri && !updates.photo.uri.startsWith('http'))
    const photoUrl = replacingPhoto && updates.photo ? await uploadZonePhoto(zoneId, updates.photo) : undefined
    const rows = await api.parking_zones.update(zoneId, {
      zone_name: updates.zone_name,
      total_capacity: updates.total_slots,
      status: updates.status,
      photo_url: photoUrl,
    })
    await recordAudit(staffId, 'Zone updated', zoneId, `${updates.zone_name || zoneId} status ${updates.status || 'unchanged'}`)
    return rows
  },

  async adjustOccupancy(zone: ZoneOccupancy, delta: number, staffId: string) {
    await requireStaff(staffId)
    const room = Math.max(0, zone.totalSlots - zone.heldSlots)
    const next = Math.min(room, Math.max(0, zone.occupiedSlots + delta))
    await api.parking_zones.update(zone.id, { occupied_slots: next })
    await recordAudit(staffId, 'Zone occupancy changed', zone.id, `${zone.name}: ${zone.occupiedSlots} -> ${next}`)
  },

  async holds(zoneId: string) {
    return api.zone_holds.forZone(zoneId)
  },

  async holdSlots(staffId: string, zoneId: string, title: string, start: string, end: string, quantity: number) {
    await requireStaff(staffId)
    const zone = await api.parking_zones.getById(zoneId)
    const count = Number(quantity)
    const from = start.trim()
    const until = end.trim()
    if (!title.trim()) throw new Error('Enter the event title.')
    if (dateError(from) || dateError(until)) throw new Error('Dates must be YYYY-MM-DD.')
    if (until < from) throw new Error('End date must be on or after the start date.')
    if (!Number.isFinite(count) || count <= 0) throw new Error('Enter how many slots to hold.')
    const capacity = Number(zone.total_slots || 0)
    const holds = await api.zone_holds.forZone(zoneId)
    const blocked = firstClosedDay(holds, zoneId, capacity, from, until)
    if (blocked) throw new Error(`${dayLabel(blocked)} is closed.`)
    const free = tightestFree(holds, capacity, from, until)
    if (count > free) throw new Error(`Only ${Math.max(0, free)} slots are available.`)
    await api.zone_holds.create({
      zone_id: zoneId,
      title: title.trim(),
      start_date: from,
      end_date: until,
      quantity: count,
    })
    await recordAudit(staffId, 'Event slot hold', zoneId, `${title.trim()} | ${from} | ${until} | ${count} | ${zoneId}`)
  },

  async remove(zoneId: string, staffId: string) {
    await requireStaff(staffId)
    const removed = await api.parking_zones.delete(zoneId)
    await recordAudit(staffId, 'Zone deleted', zoneId, 'Zone removed')
    return removed
  },
}
