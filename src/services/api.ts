import { supabase } from '../../lib/supabase'
import { approvalsRequests } from '../dto/requests/approvalsRequests'
import { dashboardBroadcastRequests, dashboardNoticeRequests, dashboardPenaltyRequests } from '../dto/requests/dashboardRequests'
import { homeRequests } from '../dto/requests/homeRequests'
import { mapsRequests } from '../dto/requests/mapsRequests'
import { passRequests } from '../dto/requests/passRequests'
import { slotRequests } from '../dto/requests/slotRequests'
import { staffAccRequests } from '../dto/requests/staffAccRequests'
import { studAccRequests } from '../dto/requests/studAccRequests'
import { walletRequests, walletTransactionRequests } from '../dto/requests/walletRequests'
import { approvalsResponce } from '../dto/responce/approvalsResponce'
import { dashboardBroadcastResponce, dashboardNoticeResponce, dashboardResponce } from '../dto/responce/dashboardResponce'
import { homeResponce } from '../dto/responce/homeResponce'
import { mapsResponce } from '../dto/responce/mapsResponce'
import { passResponce } from '../dto/responce/passResponce'
import { slotResponce } from '../dto/responce/slotResponce'
import { staffAccResponce } from '../dto/responce/staffAccResponce'
import { walletResponce, walletTransactionResponce } from '../dto/responce/walletResponce'
import { AuditLog } from '../models/audit_logs'
import { BroadcastAlert } from '../models/broadcast_alerts'
import { Notification } from '../models/notifications'
import { ParkingLog } from '../models/parking_logs'
import { ParkingPasses, PassStatus } from '../models/parking_passes'
import { ParkingZone } from '../models/parking_zones'
import { Penalties, PenaltyStatus } from '../models/penalties'
import { Transaction, TransactionStatus, TransactionType } from '../models/transactions'
import { Staff, Student } from '../models/user'
import { Vehicles } from '../models/vehicles'
import { Wallet } from '../models/wallets'

const zoneColumns = 'id:zone_id,zone_name,total_slots:total_capacity,occupied_slots,latitude,longitude,status,updated_at'

async function accountId(table: 'students' | 'staff', code: string) {
  const column = table === 'students' ? 'student_id' : 'staff_id'
  const { data, error } = await supabase.from(table).select(column).eq(column, code).maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Account not found.')
  return code
}

export const api = {
  students: {
    async getAll(): Promise<Student[]> {
      const { data, error } = await supabase.from('students').select('*').order('created_at', { ascending: false })
      if (error) throw error
      return data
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
      const { data, error } = await supabase.from('students').insert([{ student_id: id, password, email, full_name: email }]).select().single()
      if (error) throw error
      return data
    },
    async update(id: string, updates: studAccRequests): Promise<Student[]> {
      const { data, error } = await supabase.from('students').update(updates).eq('student_id', id).select()
      if (error) throw error
      return data
    },
    async remove(id: string): Promise<boolean> {
      const { error } = await supabase.from('students').delete().eq('student_id', id)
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
      const { data, error } = await supabase.from('staff').insert([staff]).select().single()
      if (error) throw error
      return data
    },
    async update(staffId: string, updates: staffAccRequests): Promise<staffAccResponce[]> {
      const { data, error } = await supabase.from('staff').update(updates).eq('staff_id', staffId).select()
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
    async update(carId: string, updates: homeRequests): Promise<homeResponce[]> {
      const { data, error } = await supabase.from('vehicles').update(updates).eq('id', carId).select()
      if (error) throw error
      return data
    },
    async delete(carId: string): Promise<boolean> {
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
    async create(zone: Omit<ParkingZone, 'id' | 'updated_at' | 'status' | 'occupied_slots'> & { occupied_slots?: number; status?: string }): Promise<ParkingZone> {
      const { data, error } = await supabase.from('parking_zones').insert([{
        zone_name: zone.zone_name,
        total_capacity: zone.total_slots,
        occupied_slots: zone.occupied_slots ?? 0,
        latitude: zone.latitude,
        longitude: zone.longitude,
        status: 'Open',
      }]).select(zoneColumns).single()
      if (error) throw error
      return data
    },
    async update(zoneId: string, updates: slotRequests): Promise<slotResponce[]> {
      const row: { zone_name?: string; total_capacity?: number; occupied_slots?: number; latitude?: number; longitude?: number; status?: string } = {}
      if (updates.zone_name !== undefined) row.zone_name = updates.zone_name
      if (updates.total_slots !== undefined) row.total_capacity = updates.total_slots
      if (updates.occupied_slots !== undefined) row.occupied_slots = updates.occupied_slots
      if (updates.latitude !== undefined) row.latitude = updates.latitude
      if (updates.longitude !== undefined) row.longitude = updates.longitude
      if (updates.status !== undefined) row.status = updates.status
      const { data, error } = await supabase.from('parking_zones').update(row).eq('zone_id', zoneId).select(zoneColumns)
      if (error) throw error
      return data
    },
    async delete(zoneId: string): Promise<boolean> {
      const { error } = await supabase.from('parking_zones').delete().eq('zone_id', zoneId)
      if (error) throw error
      return true
    },
  },

  parking_passes: {
    async getById(passId: string): Promise<ParkingPasses> {
      const { data, error } = await supabase.from('parking_passes').select('*').eq('id', passId).single()
      if (error) throw error
      return data
    },
    async getByUser(studentId: string): Promise<ParkingPasses[]> {
      const ownerId = await accountId('students', studentId)
      const { data, error } = await supabase.from('parking_passes').select('*').eq('student_id', ownerId).order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getByVehicle(vehicleId: string): Promise<ParkingPasses[]> {
      const { data, error } = await supabase.from('parking_passes').select('*').eq('vehicle_id', vehicleId).order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getByStatus(status: PassStatus): Promise<ParkingPasses[]> {
      const { data, error } = await supabase.from('parking_passes').select('*').eq('status', status).order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getRecent(limit = 5): Promise<ParkingPasses[]> {
      const { data, error } = await supabase.from('parking_passes').select('*').order('created_at', { ascending: false }).limit(limit)
      if (error) throw error
      return data
    },
    async getByPlate(plateNumber: string): Promise<ParkingPasses[]> {
      const car = await api.vehicles.getByPlate(plateNumber)
      if (!car) return []
      return this.getByVehicle(car.id)
    },
    async create(pass: passRequests): Promise<passResponce[]> {
      const ownerId = await accountId('students', pass.student_id)
      const { data, error } = await supabase.from('parking_passes').insert([{ ...pass, student_id: ownerId }]).select()
      if (error) throw error
      return data
    },
    async update(passId: string, updates: approvalsRequests): Promise<approvalsResponce[]> {
      const { data, error } = await supabase.from('parking_passes').update(updates).eq('id', passId).select()
      if (error) throw error
      return data
    },
    async updateStatus(passId: string, status: PassStatus): Promise<approvalsResponce[]> {
      return this.update(passId, { status })
    },
    async remove(passId: string): Promise<boolean> {
      const { error } = await supabase.from('parking_passes').delete().eq('id', passId)
      if (error) throw error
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
    async register(log: mapsRequests): Promise<mapsResponce> {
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
    async update(walletId: string, updates: walletRequests): Promise<walletResponce[]> {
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
    async create(transaction: { wallet_id: string; amount: number; type: TransactionType; status?: TransactionStatus; reference_id?: string | null; pass_id?: string | null; penalty_id?: string | null; parking_log_id?: string | null }): Promise<Transaction> {
      const { data, error } = await supabase.from('transactions').insert([transaction]).select().single()
      if (error) throw error
      return data
    },
    async update(transactionId: string, updates: walletTransactionRequests): Promise<walletTransactionResponce[]> {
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
    async update(penaltyId: string, updates: dashboardPenaltyRequests): Promise<dashboardResponce[]> {
      const { data, error } = await supabase.from('penalties').update(updates).eq('id', penaltyId).select()
      if (error) throw error
      return data
    },
    async remove(penaltyId: string): Promise<boolean> {
      const { error } = await supabase.from('penalties').delete().eq('id', penaltyId)
      if (error) throw error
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
    async create(alert: Omit<BroadcastAlert, 'id' | 'created_at'>): Promise<BroadcastAlert> {
      const { data, error } = await supabase.from('broadcast_alerts').insert([alert]).select().single()
      if (error) throw error
      return data
    },
    async update(alertId: string, updates: dashboardBroadcastRequests): Promise<dashboardBroadcastResponce[]> {
      const { data, error } = await supabase.from('broadcast_alerts').update(updates).eq('id', alertId).select()
      if (error) throw error
      return data
    },
    async remove(alertId: string): Promise<boolean> {
      const { error } = await supabase.from('broadcast_alerts').delete().eq('id', alertId)
      if (error) throw error
      return true
    },
  },

  notifications: {
    async getAll(): Promise<Notification[]> {
      const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async getById(id: string): Promise<Notification> {
      const { data, error } = await supabase.from('notifications').select('*').eq('id', id).single()
      if (error) throw error
      return data
    },
    async getByStudent(studentId: string): Promise<Notification[]> {
      const ownerId = await accountId('students', studentId)
      const { data, error } = await supabase.from('notifications').select('*').eq('student_id', ownerId).order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async create(notice: Omit<Notification, 'id' | 'created_at' | 'is_read' | 'issued_by_staff_id'> & { is_read?: boolean; issued_by_staff_id?: string | null }): Promise<Notification[]> {
      const { data, error } = await supabase.from('notifications').insert([notice]).select()
      if (error) throw error
      return data
    },
    async update(id: string, updates: dashboardNoticeRequests): Promise<dashboardNoticeResponce[]> {
      const { data, error } = await supabase.from('notifications').update(updates).eq('id', id).select()
      if (error) throw error
      return data
    },
    async remove(id: string): Promise<boolean> {
      const { error } = await supabase.from('notifications').delete().eq('id', id)
      if (error) throw error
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
    async create(log: Omit<AuditLog, 'id' | 'timestamp'>): Promise<AuditLog> {
      const { data, error } = await supabase.from('audit_logs').insert([log]).select().single()
      if (error) throw error
      return data
    },
  },
}
