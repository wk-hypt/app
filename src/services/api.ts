import { buckets, listFolder, objectPath, removeObjects } from '../../lib/storage'
import { supabase } from '../../lib/supabase'
import { audit_logsRequests } from '../dto/requests/audit_logs'
import { broadcast_alertsRequests } from '../dto/requests/broadcast_alerts'
import { parking_logsRequests } from '../dto/requests/parking_logs'
import { parking_passesRequests } from '../dto/requests/parking_passes'
import { parking_zonesRequests } from '../dto/requests/parking_zones'
import { penaltiesRequests } from '../dto/requests/penalties'
import { staffRequests } from '../dto/requests/staff'
import { studentsRequests } from '../dto/requests/students'
import { transactionsRequests } from '../dto/requests/transactions'
import { vehiclesRequests } from '../dto/requests/vehicles'
import { walletsRequests } from '../dto/requests/wallets'
import { audit_logsResponce } from '../dto/responce/audit_logs'
import { broadcast_alertsResponce } from '../dto/responce/broadcast_alerts'
import { parking_logsResponce } from '../dto/responce/parking_logs'
import { parking_passesResponce } from '../dto/responce/parking_passes'
import { parking_zonesResponce } from '../dto/responce/parking_zones'
import { penaltiesResponce } from '../dto/responce/penalties'
import { staffResponce } from '../dto/responce/staff'
import { studentsResponce } from '../dto/responce/students'
import { transactionsResponce } from '../dto/responce/transactions'
import { vehiclesResponce } from '../dto/responce/vehicles'
import { walletsResponce } from '../dto/responce/wallets'
import { AuditLog } from '../models/audit_logs'
import { BroadcastAlert } from '../models/broadcast_alerts'
import { ParkingLog } from '../models/parking_logs'
import { ParkingPasses, PassStatus } from '../models/parking_passes'
import { ParkingZone } from '../models/parking_zones'
import { ZoneHold } from '../models/zone_holds'
import { Penalties, PenaltyStatus } from '../models/penalties'
import { Transaction, TransactionType } from '../models/transactions'
import { Staff, Student } from '../models/user'
import { Vehicles } from '../models/vehicles'
import { Wallet } from '../models/wallets'
import { hashPassword } from './password'

const zoneColumns = 'id:zone_id,zone_name,total_slots:total_capacity,occupied_slots,latitude,longitude,status,photo_url,updated_at'

function passStatusForDb(status: string) {
  if (status === 'Cancelled') return 'cancelled'
  if (status === 'Expired') return 'expired'
  return status
}

function passFromDb<T extends { status: string }>(row: T): T {
  if (row.status === 'cancelled') return { ...row, status: 'Cancelled' }
  if (row.status === 'expired') return { ...row, status: 'Expired' }
  return row
}

async function accountId(table: 'students' | 'staff', code: string) {
  const column = table === 'students' ? 'student_id' : 'staff_id'
  const { data, error } = await supabase.from(table).select(column).eq(column, code).maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Account not found.')
  return code
}

async function deleteVehicleRecords(carId: string) {
  const car = await api.vehicles.getById(carId)
  const [{ data: logs, error: logError }, passes] = await Promise.all([
    supabase.from('parking_logs').select('id, zone_id, status').eq('vehicle_id', carId),
    api.parking_passes.getByVehicle(carId),
  ])
  if (logError) throw logError

  if (await api.penalties.hasUnpaidForPlate(car.plate_number)) {
    throw new Error('This vehicle has an unpaid penalty.')
  }

  const openPass = passes.some((pass) => pass.status === 'Pending' || pass.status === 'Approved & Active')
  const parkedNow = (logs ?? []).some((log) => String(log.status).toLowerCase() === 'parked')
  if (openPass || parkedNow) {
    throw new Error('This vehicle has a pass or an open session.')
  }

  const passIds = passes.map((pass) => pass.id)
  const logIds = (logs ?? []).map((log) => log.id)
  if (passIds.length) {
    const { error } = await supabase.from('transactions').update({ pass_id: null }).in('pass_id', passIds)
    if (error) throw error
  }
  if (logIds.length) {
    const { error } = await supabase.from('transactions').update({ parking_log_id: null }).in('parking_log_id', logIds)
    if (error) throw error
  }
  if (logIds.length) {
    const { error } = await supabase.from('parking_logs').delete().in('id', logIds)
    if (error) throw error
  }
  if (passIds.length) {
    const { error } = await supabase.from('parking_passes').delete().in('id', passIds)
    if (error) throw error
  }

  const tax = objectPath(car.road_tax_url, buckets.roadTax)
  if (tax) await removeObjects(buckets.roadTax, [tax])
}

async function deleteStudentRecords(studentId: string) {
  const [vehicles, passes, logs, penalties, wallet] = await Promise.all([
    api.vehicles.getByUserId(studentId),
    api.parking_passes.getByUser(studentId),
    api.parking_logs.getByStudent(studentId),
    api.penalties.getByStudent(studentId),
    api.wallets.getByStudent(studentId),
  ])

  if (penalties.some((penalty) => String(penalty.status).toLowerCase() === 'unpaid')) {
    throw new Error('This student has an unpaid penalty.')
  }

  const passIds = passes.map((pass) => pass.id)
  const penaltyIds = penalties.map((penalty) => penalty.id)
  const logIds = logs.map((log) => log.id)
  if (wallet) {
    const { error } = await supabase.from('transactions').update({ pass_id: null, penalty_id: null, parking_log_id: null }).eq('wallet_id', wallet.id)
    if (error) throw error
  }
  if (passIds.length) {
    const { error } = await supabase.from('transactions').update({ pass_id: null }).in('pass_id', passIds)
    if (error) throw error
  }
  if (penaltyIds.length) {
    const { error } = await supabase.from('transactions').update({ penalty_id: null }).in('penalty_id', penaltyIds)
    if (error) throw error
  }
  if (logIds.length) {
    const { error } = await supabase.from('transactions').update({ parking_log_id: null }).in('parking_log_id', logIds)
    if (error) throw error
  }
  if (logIds.length) {
    const { error } = await supabase.from('parking_logs').delete().in('id', logIds)
    if (error) throw error
  }
  if (passIds.length) {
    const { error } = await supabase.from('parking_passes').delete().in('id', passIds)
    if (error) throw error
  }
  if (penaltyIds.length) {
    const { error } = await supabase.from('penalties').delete().in('id', penaltyIds)
    if (error) throw error
  }

  const taxPaths = vehicles.map((car) => objectPath(car.road_tax_url, buckets.roadTax)).filter((path): path is string => Boolean(path))
  const stored = await listFolder(buckets.roadTax, `road-tax/${studentId}`)
  await removeObjects(buckets.roadTax, [...taxPaths, ...stored])

  if (vehicles.length) {
    const { error } = await supabase.from('vehicles').delete().eq('student_id', studentId)
    if (error) throw error
  }
}

export const api = {
  students: {
    async getAll(): Promise<Student[]> {
      const pageSize = 1000
      const rows: Student[] = []
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase.from('students').select('*').order('student_id', { ascending: true }).range(from, from + pageSize - 1)
        if (error) throw error
        rows.push(...(data ?? []))
        if (!data || data.length < pageSize) break
      }
      return rows
    },
    async getById(id: string, password: string): Promise<Student | null> {
      const { data, error } = await supabase.from('students').select('*').eq('student_id', id).eq('password', password).maybeSingle()
      if (error) throw error
      return data
    },
    async findByEmail(email: string): Promise<Student | null> {
      const { data, error } = await supabase.from('students').select('*').ilike('email', email.trim()).maybeSingle()
      if (error) throw error
      return data
    },
    async checkExists(id: string): Promise<Student | null> {
      const { data, error } = await supabase.from('students').select('*').eq('student_id', id).maybeSingle()
      if (error) throw error
      return data
    },
    async create(id: string, password: string, email: string): Promise<Student> {
      const hashed = await hashPassword(password)
      const { data, error } = await supabase.from('students').insert([{ student_id: id, password: hashed, email, full_name: email }]).select().single()
      if (error) throw error
      return data
    },
    async update(id: string, updates: Partial<studentsRequests>): Promise<studentsResponce[]> {
      const next = updates.password ? { ...updates, password: await hashPassword(updates.password) } : updates
      const { data, error } = await supabase.from('students').update(next).eq('student_id', id).select()
      if (error) throw error
      return data
    },
    async remove(id: string): Promise<boolean> {
      const studentId = id.trim()
      await deleteStudentRecords(studentId)
      const { error } = await supabase.from('students').delete().eq('student_id', studentId)
      if (error) throw error
      return true
    },
  },

  staff: {
    async getAll(): Promise<Staff[]> {
      const { data, error } = await supabase.from('staff').select('*')
      if (error) throw error
      return data
    },
    async getById(id: string, password: string): Promise<Staff | null> {
      const { data, error } = await supabase.from('staff').select('*').eq('staff_id', id).eq('password', password).maybeSingle()
      if (error) throw error
      return data
    },
    async getByStaffId(staffId: string): Promise<Staff> {
      const { data, error } = await supabase.from('staff').select('*').eq('staff_id', staffId).single()
      if (error) throw error
      return data
    },
    async findByEmail(email: string): Promise<Staff | null> {
      const { data, error } = await supabase.from('staff').select('*').ilike('email', email.trim()).maybeSingle()
      if (error) throw error
      return data
    },
    async create(staff: Omit<Staff, 'user_type' | 'created_at'>): Promise<Staff> {
      const next = staff.password ? { ...staff, password: await hashPassword(staff.password) } : staff
      const { data, error } = await supabase.from('staff').insert([next]).select().single()
      if (error) throw error
      return data
    },
    async update(staffId: string, updates: Partial<staffRequests>): Promise<staffResponce[]> {
      const next = updates.password ? { ...updates, password: await hashPassword(updates.password) } : updates
      const { data, error } = await supabase.from('staff').update(next).eq('staff_id', staffId).select()
      if (error) throw error
      return data
    },
    async remove(staffId: string): Promise<boolean> {
      const { error } = await supabase.from('staff').delete().eq('staff_id', staffId)
      if (error) throw error
      return true
    },
  },

  vehicles: {
    async getAll(): Promise<Vehicles[]> {
      const { data, error } = await supabase.from('vehicles').select('*')
      if (error) throw error
      return data
    },
    async getById(vehicleId: string): Promise<Vehicles> {
      const { data, error } = await supabase.from('vehicles').select('*').eq('id', vehicleId).single()
      if (error) throw error
      return data
    },
    async getByUserId(userId: string): Promise<Vehicles[]> {
      const ownerId = await accountId('students', userId)
      const { data, error } = await supabase.from('vehicles').select('*').eq('student_id', ownerId)
      if (error) throw error
      return data
    },
    async getByPlate(plateNumber: string): Promise<Vehicles | null> {
      const { data, error } = await supabase.from('vehicles').select('*').eq('plate_number', plateNumber.trim().toUpperCase()).maybeSingle()
      if (error) throw error
      return data
    },
    async register(carData: { student_id: string; plate_number: string; car_model: string; color?: string; road_tax_url: string }): Promise<Vehicles[]> {
      const ownerId = await accountId('students', carData.student_id)
      const { data, error } = await supabase.from('vehicles').insert([{
        student_id: ownerId,
        plate_number: carData.plate_number.trim().toUpperCase(),
        car_model: carData.car_model,
        color: carData.color,
        road_tax_url: carData.road_tax_url,
      }]).select()
      if (error) throw error
      return data
    },
    async update(carId: string, updates: Partial<vehiclesRequests>): Promise<vehiclesResponce[]> {
      const { data, error } = await supabase.from('vehicles').update(updates).eq('id', carId).select()
      if (error) throw error
      return data
    },
    async delete(carId: string): Promise<boolean> {
      await deleteVehicleRecords(carId)
      const { error } = await supabase.from('vehicles').delete().eq('id', carId)
      if (error) throw error
      return true
    },
  },

  parking_zones: {
    async getAll(): Promise<ParkingZone[]> {
      const { data, error } = await supabase.from('parking_zones').select(zoneColumns)
      if (error) throw error
      return data
    },
    async getById(zoneId: string): Promise<ParkingZone> {
      const { data, error } = await supabase.from('parking_zones').select(zoneColumns).eq('zone_id', zoneId).single()
      if (error) throw error
      return data
    },
    async create(zone: Omit<ParkingZone, 'updated_at' | 'occupied_slots' | 'status'> & { occupied_slots?: number; status?: string }): Promise<ParkingZone> {
      const { data, error } = await supabase.from('parking_zones').insert([{
        zone_id: zone.id,
        zone_name: zone.zone_name,
        total_capacity: zone.total_slots,
        occupied_slots: zone.occupied_slots ?? 0,
        latitude: zone.latitude,
        longitude: zone.longitude,
        status: zone.status ?? 'Open',
        photo_url: zone.photo_url ?? null,
      }]).select(zoneColumns).single()
      if (error) throw error
      return data
    },
    async update(zoneId: string, updates: parking_zonesRequests): Promise<parking_zonesResponce[]> {
      const row: parking_zonesRequests = {}
      if (updates.zone_name !== undefined) row.zone_name = updates.zone_name
      if (updates.total_capacity !== undefined) row.total_capacity = updates.total_capacity
      if (updates.occupied_slots !== undefined) row.occupied_slots = updates.occupied_slots
      if (updates.latitude !== undefined) row.latitude = updates.latitude
      if (updates.longitude !== undefined) row.longitude = updates.longitude
      if (updates.status !== undefined) row.status = updates.status
      if (updates.photo_url !== undefined) row.photo_url = updates.photo_url
      const { data, error } = await supabase.from('parking_zones').update(row).eq('zone_id', zoneId).select('*')
      if (error) throw error
      return data
    },
    async delete(zoneId: string): Promise<boolean> {
      const { error } = await supabase.from('parking_zones').delete().eq('zone_id', zoneId)
      if (error) throw error
      return true
    },
  },

  zone_holds: {
    async list(): Promise<ZoneHold[]> {
      const { data, error } = await supabase.from('zone_holds').select('*')
      if (error) throw error
      return data
    },
    async forZone(zoneId: string): Promise<ZoneHold[]> {
      const { data, error } = await supabase.from('zone_holds').select('*').eq('zone_id', zoneId)
      if (error) throw error
      return data
    },
    async create(hold: Pick<ZoneHold, 'zone_id' | 'title' | 'start_date' | 'end_date' | 'quantity'>): Promise<ZoneHold> {
      const { data, error } = await supabase.from('zone_holds').insert([hold]).select().single()
      if (error) throw error
      return data
    },
  },

  parking_passes: {
    async getById(passId: string): Promise<ParkingPasses> {
      const { data, error } = await supabase.from('parking_passes').select('*').eq('id', passId).single()
      if (error) throw error
      return passFromDb(data)
    },
    async getByUser(studentId: string): Promise<ParkingPasses[]> {
      const ownerId = await accountId('students', studentId)
      const { data, error } = await supabase.from('parking_passes').select('*').eq('student_id', ownerId).order('created_at', { ascending: false })
      if (error) throw error
      return data.map(passFromDb)
    },
    async getByVehicle(vehicleId: string): Promise<ParkingPasses[]> {
      const { data, error } = await supabase.from('parking_passes').select('*').eq('vehicle_id', vehicleId).order('created_at', { ascending: false })
      if (error) throw error
      return data.map(passFromDb)
    },
    async getByStatus(status: PassStatus): Promise<ParkingPasses[]> {
      const { data, error } = await supabase.from('parking_passes').select('*').eq('status', passStatusForDb(status)).order('created_at', { ascending: false })
      if (error) throw error
      return data.map(passFromDb)
    },
    async getRecent(limit = 5): Promise<ParkingPasses[]> {
      const { data, error } = await supabase.from('parking_passes').select('*').order('created_at', { ascending: false }).limit(limit)
      if (error) throw error
      return data.map(passFromDb)
    },
    async getByPlate(plateNumber: string): Promise<ParkingPasses[]> {
      const car = await api.vehicles.getByPlate(plateNumber)
      if (!car) return []
      return this.getByVehicle(car.id)
    },
    async create(pass: parking_passesRequests): Promise<parking_passesResponce[]> {
      const ownerId = await accountId('students', pass.student_id)
      const { data, error } = await supabase.from('parking_passes').insert([{ ...pass, student_id: ownerId, status: passStatusForDb(pass.status) }]).select()
      if (error) throw error
      return data.map(passFromDb)
    },
    async update(passId: string, updates: Partial<parking_passesRequests>): Promise<parking_passesResponce[]> {
      const row = updates.status ? { ...updates, status: passStatusForDb(updates.status) } : updates
      const { data, error } = await supabase.from('parking_passes').update(row).eq('id', passId).select()
      if (error) throw error
      return data.map(passFromDb)
    },
    async updateStatus(passId: string, status: PassStatus): Promise<parking_passesResponce[]> {
      return this.update(passId, { status })
    },
    async remove(passId: string): Promise<boolean> {
      const { error } = await supabase.from('parking_passes').delete().eq('id', passId)
      if (error) throw error
      return true
    },
    async hideFromStaff(passId: string): Promise<boolean> {
      const { data, error } = await supabase.from('parking_passes').update({ hidden_from_staff: true }).eq('id', passId).select('id')
      if (error) throw error
      if (!data?.length) throw new Error('This pass was not removed.')
      return true
    },
    async hideFromStudent(passId: string): Promise<boolean> {
      const { data, error } = await supabase.from('parking_passes').update({ hidden_from_student: true }).eq('id', passId).select('id')
      if (error) throw error
      if (!data?.length) throw new Error('This pass was not removed.')
      return true
    },
  },

  parking_logs: {
    async getByStudent(studentId: string): Promise<ParkingLog[]> {
      const ownerId = await accountId('students', studentId)
      const { data, error } = await supabase.from('parking_logs').select('*').eq('student_id', ownerId).order('parked_at', { ascending: false })
      if (error) throw error
      return data
    },
    async listParked(): Promise<ParkingLog[]> {
      const { data, error } = await supabase.from('parking_logs').select('*').eq('status', 'parked').order('parked_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getOpenByStudent(studentId: string): Promise<ParkingLog | null> {
      const ownerId = await accountId('students', studentId)
      const { data, error } = await supabase.from('parking_logs').select('*').eq('student_id', ownerId).eq('status', 'parked').maybeSingle()
      if (error) throw error
      return data
    },
    async getByZones(zoneIds: string[]): Promise<ParkingLog[]> {
      if (!zoneIds.length) return []
      const { data, error } = await supabase.from('parking_logs').select('*').in('zone_id', zoneIds)
      if (error) throw error
      return data
    },
    async getOpenByVehicle(vehicleId: string): Promise<ParkingLog | null> {
      const { data, error } = await supabase.from('parking_logs').select('*').eq('vehicle_id', vehicleId).eq('status', 'parked').maybeSingle()
      if (error) throw error
      return data
    },
    async register(log: parking_logsRequests): Promise<parking_logsResponce> {
      const ownerId = await accountId('students', log.student_id)
      const { data, error } = await supabase.from('parking_logs').insert([{ ...log, student_id: ownerId, status: 'parked' }]).select().single()
      if (error) throw error
      return data
    },
    async exit(logId: string, fee: number): Promise<ParkingLog[]> {
      const { data, error } = await supabase.from('parking_logs').update({
        status: 'exited',
        exited_at: new Date().toISOString(),
        fee,
      }).eq('id', logId).select()
      if (error) throw error
      return data
    },
    async remove(logId: string): Promise<boolean> {
      const { error: clearError } = await supabase.from('transactions').update({ parking_log_id: null }).eq('parking_log_id', logId)
      if (clearError) throw clearError
      const { error } = await supabase.from('parking_logs').delete().eq('id', logId)
      if (error) throw error
      return true
    },
  },

  wallets: {
    async getById(walletId: string): Promise<Wallet> {
      const { data, error } = await supabase.from('wallets').select('*').eq('id', walletId).single()
      if (error) throw error
      return data
    },
    async getByStudent(studentId: string): Promise<Wallet | null> {
      const ownerId = await accountId('students', studentId)
      const { data, error } = await supabase.from('wallets').select('*').eq('student_id', ownerId).maybeSingle()
      if (error) throw error
      return data
    },
    async create(wallet: Omit<Wallet, 'id' | 'updated_at'> & { balance?: number }): Promise<Wallet> {
      const ownerId = await accountId('students', wallet.student_id)
      const { data, error } = await supabase.from('wallets').insert([{ ...wallet, student_id: ownerId }]).select().single()
      if (error) throw error
      return data
    },
    async update(walletId: string, updates: Partial<walletsRequests>): Promise<walletsResponce[]> {
      const { data, error } = await supabase.from('wallets').update(updates).eq('id', walletId).select()
      if (error) throw error
      return data
    },
    async remove(walletId: string): Promise<boolean> {
      const { error } = await supabase.from('wallets').delete().eq('id', walletId)
      if (error) throw error
      return true
    },
  },

  transactions: {
    async getById(transactionId: string): Promise<Transaction> {
      const { data, error } = await supabase.from('transactions').select('*').eq('id', transactionId).single()
      if (error) throw error
      return data
    },
    async getAll(): Promise<Transaction[]> {
      const { data, error } = await supabase.from('transactions').select('*').order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getByWallet(walletId: string): Promise<Transaction[]> {
      const { data, error } = await supabase.from('transactions').select('*').eq('wallet_id', walletId).order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getByType(type: TransactionType): Promise<Transaction[]> {
      const { data, error } = await supabase.from('transactions').select('*').eq('type', type).order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getByReference(referenceId: string): Promise<Transaction[]> {
      const { data, error } = await supabase.from('transactions').select('*').eq('reference_id', referenceId).order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async create(transaction: transactionsRequests): Promise<transactionsResponce> {
      const { data, error } = await supabase.from('transactions').insert([transaction]).select().single()
      if (error) throw error
      return data
    },
    async update(transactionId: string, updates: Partial<transactionsRequests>): Promise<transactionsResponce[]> {
      const { data, error } = await supabase.from('transactions').update(updates).eq('id', transactionId).select()
      if (error) throw error
      return data
    },
    async remove(transactionId: string): Promise<boolean> {
      const { error } = await supabase.from('transactions').delete().eq('id', transactionId)
      if (error) throw error
      return true
    },
  },

  penalties: {
    async getById(penaltyId: string): Promise<Penalties> {
      const { data, error } = await supabase.from('penalties').select('*').eq('id', penaltyId).single()
      if (error) throw error
      return data
    },
    async getByStudent(studentId: string): Promise<Penalties[]> {
      const ownerId = await accountId('students', studentId)
      const { data, error } = await supabase.from('penalties').select('*').eq('student_id', ownerId).order('issued_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getByStaff(staffId: string): Promise<Penalties[]> {
      const issuerId = await accountId('staff', staffId)
      const { data, error } = await supabase.from('penalties').select('*').eq('issued_by_staff_id', issuerId).order('issued_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getAll(): Promise<Penalties[]> {
      const { data, error } = await supabase.from('penalties').select('*').order('issued_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getByStatus(status: PenaltyStatus): Promise<Penalties[]> {
      const { data, error } = await supabase.from('penalties').select('*').eq('status', status).order('issued_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getByPlate(plateNumber: string): Promise<Penalties[]> {
      const { data, error } = await supabase.from('penalties').select('*').eq('plate_number', plateNumber.trim().toUpperCase()).order('issued_at', { ascending: false })
      if (error) throw error
      return data
    },
    async hasUnpaidForPlate(plateNumber: string): Promise<boolean> {
      const key = plateNumber.toUpperCase().replace(/[^A-Z0-9]/g, '')
      if (!key) return false
      const { data, error } = await supabase.from('penalties').select('plate_number, status')
      if (error) throw error
      return (data ?? []).some((row) => String(row.status).toLowerCase() === 'unpaid' && row.plate_number.toUpperCase().replace(/[^A-Z0-9]/g, '') === key)
    },
    async getByQr(qrCodeHash: string): Promise<Penalties | null> {
      const { data, error } = await supabase.from('penalties').select('*').eq('qr_code_hash', qrCodeHash).maybeSingle()
      if (error) throw error
      return data
    },
    async create(penalty: Omit<Penalties, 'id' | 'issued_at' | 'student_id'> & { issued_at?: string; student_id?: string | null }): Promise<Penalties> {
      const issuerId = await accountId('staff', penalty.issued_by_staff_id)
      const ownerId = penalty.student_id ? await accountId('students', penalty.student_id) : null
      const { data, error } = await supabase.from('penalties').insert([{
        ...penalty,
        student_id: ownerId,
        issued_by_staff_id: issuerId,
        plate_number: penalty.plate_number.trim().toUpperCase(),
      }]).select().single()
      if (error) throw error
      return data
    },
    async claimByPlate(plateNumber: string, studentId: string): Promise<Penalties[]> {
      const ownerId = await accountId('students', studentId)
      const { data, error } = await supabase
        .from('penalties')
        .update({ student_id: ownerId })
        .eq('plate_number', plateNumber.trim().toUpperCase())
        .is('student_id', null)
        .eq('status', 'unpaid')
        .select()
      if (error) throw error
      return data
    },
    async update(penaltyId: string, updates: Partial<penaltiesRequests>): Promise<penaltiesResponce[]> {
      const { data, error } = await supabase.from('penalties').update(updates).eq('id', penaltyId).select()
      if (error) throw error
      return data
    },
    async remove(penaltyId: string): Promise<boolean> {
      const { error: clearError } = await supabase.from('transactions').update({ penalty_id: null }).eq('penalty_id', penaltyId)
      if (clearError) throw clearError
      const { data, error } = await supabase.from('penalties').delete().eq('id', penaltyId).select('id')
      if (error) throw error
      if (!data?.length) throw new Error('This penalty was not removed.')
      return true
    },
  },

  broadcastAlerts: {
    async getAll(): Promise<BroadcastAlert[]> {
      const { data, error } = await supabase.from('broadcast_alerts').select('*').order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getById(alertId: string): Promise<BroadcastAlert> {
      const { data, error } = await supabase.from('broadcast_alerts').select('*').eq('id', alertId).single()
      if (error) throw error
      return data
    },
    async getByStaff(staffId: string): Promise<BroadcastAlert[]> {
      const { data, error } = await supabase.from('broadcast_alerts').select('*').eq('issued_by_staff_id', staffId).order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async create(alert: broadcast_alertsRequests): Promise<broadcast_alertsResponce> {
      const { data, error } = await supabase.from('broadcast_alerts').insert([alert]).select().single()
      if (error) throw error
      return data
    },
    async update(alertId: string, updates: Partial<broadcast_alertsRequests>): Promise<broadcast_alertsResponce[]> {
      const { data, error } = await supabase.from('broadcast_alerts').update(updates).eq('id', alertId).select()
      if (error) throw error
      return data
    },
    async remove(alertId: string): Promise<boolean> {
      const { data, error } = await supabase.from('broadcast_alerts').delete().eq('id', alertId).select('id')
      if (error) throw error
      if (!data?.length) throw new Error('This broadcast was not removed.')
      return true
    },
  },

  auditLogs: {
    async getAll(): Promise<AuditLog[]> {
      const { data, error } = await supabase.from('audit_logs').select('*').order('timestamp', { ascending: false })
      if (error) throw error
      return data
    },
    async getById(logId: string): Promise<AuditLog> {
      const { data, error } = await supabase.from('audit_logs').select('*').eq('id', logId).single()
      if (error) throw error
      return data
    },
    async getByStaff(staffId: string): Promise<AuditLog[]> {
      const { data, error } = await supabase.from('audit_logs').select('*').eq('staff_id', staffId).order('timestamp', { ascending: false })
      if (error) throw error
      return data
    },
    async create(log: audit_logsRequests): Promise<audit_logsResponce> {
      const { data, error } = await supabase.from('audit_logs').insert([log]).select().single()
      if (error) throw error
      return data
    },
  },
}
