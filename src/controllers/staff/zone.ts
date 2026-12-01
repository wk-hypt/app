import { PickedPhoto, uploadZonePhoto } from '../../../lib/storage'
import { dateError } from '../../rules/fields'
import { assertZoneStatus } from '../../models/parking_zones'
import { api } from '../../services/api'
import { recordAudit, requireStaff } from './access'

export interface ZoneOccupancy {
  id: string
  name: string
  totalSlots: number
  occupiedSlots: number
  availableSlots: number
  latitude?: number
  longitude?: number
  status: string
  photoUrl?: string | null
}

export const zoneController = {
  async overview(): Promise<ZoneOccupancy[]> {
    const zones = await api.parking_zones.getAll()
    return zones.map((zone) => {
      const totalSlots = Number(zone.total_slots) || 0
      const occupiedSlots = Number(zone.occupied_slots) || 0
      return {
        id: zone.id,
        name: zone.zone_name,
        totalSlots,
        occupiedSlots,
        availableSlots: Math.max(0, totalSlots - occupiedSlots),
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
      const current = await api.parking_zones.getById(zoneId)
      const occupied = Number(current.occupied_slots || 0)
      if (slots < occupied) throw new Error(`Capacity cannot be below the ${occupied} occupied slots.`)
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
    const next = Math.min(zone.totalSlots, Math.max(0, zone.occupiedSlots + delta))
    await api.parking_zones.update(zone.id, { occupied_slots: next })
    await recordAudit(staffId, 'Zone occupancy changed', zone.id, `${zone.name}: ${zone.occupiedSlots} -> ${next}`)
  },

  async holdSlots(staffId: string, zoneId: string, title: string, start: string, end: string, quantity: number) {
    await requireStaff(staffId)
    const zone = await api.parking_zones.getById(zoneId)
    const available = Math.max(0, Number(zone.total_slots || 0) - Number(zone.occupied_slots || 0))
    const count = Number(quantity)
    if (!title.trim()) throw new Error('Enter the event title.')
    if (dateError(start) || dateError(end)) throw new Error('Dates must be YYYY-MM-DD.')
    if (end.trim() < start.trim()) throw new Error('End date must be on or after the start date.')
    if (!Number.isFinite(count) || count <= 0) throw new Error('Enter how many slots to hold.')
    if (count > available) throw new Error(`Only ${available} slots are available.`)
    await api.parking_zones.update(zoneId, { occupied_slots: Number(zone.occupied_slots || 0) + count })
    await recordAudit(staffId, 'Event slot hold', zoneId, `${title.trim()} | ${start.trim()} | ${end.trim()} | ${count} | ${zoneId}`)
  },

  async remove(zoneId: string, staffId: string) {
    await requireStaff(staffId)
    const removed = await api.parking_zones.delete(zoneId)
    await recordAudit(staffId, 'Zone deleted', zoneId, 'Zone removed')
    return removed
  },
}
