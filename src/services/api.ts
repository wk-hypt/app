import { supabase } from '../../lib/supabase'

export const api = {
  // ==================== STUDENTS ====================
  students: {
    async getById(id: string, password: string) {
      const { data, error } = await supabase.from('students').select('*').eq('student_id', id).eq('password', password).single()
      if (error) throw error
      return data
    },
    async create(id: string, password: string, name: string) {
      const { data, error } = await supabase.from('students').insert([{ student_id: id, password: password, full_name: name }]).select().single()
      if (error) throw error
      return data
    },
    async checkExists(id: string) {
      const { data, error } = await supabase.from('students').select('*').eq('student_id', id).maybeSingle()
      if (error) throw error
      return data
    },
    async update(id: string, updates: any) {
      const { data, error } = await supabase.from('students').update(updates).eq('student_id', id).select()
      if (error) throw error
      return data
    }
  },

  // ==================== STAFF (Read-Only / RU) ====================
  staff: {
    async getById(id: string, password: string) {
      const { data, error } = await supabase.from('staff').select('*').eq('staff_id', id).eq('password', password).maybeSingle()
      if (error) throw error
      return data
    },
    async getByStaffId(staffId: string) {
      const { data, error } = await supabase.from('staff').select('*').eq('staff_id', staffId).single()
      if (error) throw error
      return data
    },
    async getAll() {
      const { data, error } = await supabase.from('staff').select('*')
      if (error) throw error
      return data
    }
  },

  // ==================== CARS ====================
  cars: {
    async getByUserId(userId: string) {
      const { data, error } = await supabase.from('cars').select('*').eq('user_id', userId)
      if (error) throw error
      return data
    },
    async register(carData: { user_id: string; plate_number: string; model?: string }) {
      const { data, error } = await supabase.from('cars').insert([carData]).select()
      if (error) throw error
      return data
    },
    async delete(carId: string) {
      const { error } = await supabase.from('cars').delete().eq('id', carId)
      if (error) throw error
      return true
    }
  },

  // ==================== PARKING SLOTS ====================
  parkingSlots: {
    async getAll() {
      const { data, error } = await supabase.from('parking_slots').select('*')
      if (error) throw error
      return data
    },
    async getByZone(zoneId: string) {
      const { data, error } = await supabase.from('parking_slots').select('*').eq('zone_id', zoneId)
      if (error) throw error
      return data
    },
    async updateStatus(slotId: string, status: string) {
      const { data, error } = await supabase.from('parking_slots').update({ status }).eq('id', slotId).select()
      if (error) throw error
      return data
    }
  },

  // ==================== PARKING ZONES ====================
  parkingZones: {
    async getAll() {
      const { data, error } = await supabase.from('parking_zones').select('*')
      if (error) throw error
      return data
    },
    async getById(zoneId: string) {
      const { data, error } = await supabase.from('parking_zones').select('*').eq('id', zoneId).single()
      if (error) throw error
      return data
    }
  },

  // ==================== PASSES ====================
  passes: {
    async getByUser(userId: string) {
      const { data, error } = await supabase.from('passes').select('*').eq('user_id', userId)
      if (error) throw error
      return data
    },
    async create(passData: any) {
      const { data, error } = await supabase.from('passes').insert([passData]).select()
      if (error) throw error
      return data
    },
    async cancel(passId: string) {
      const { data, error } = await supabase.from('passes').update({ status: 'cancelled' }).eq('id', passId).select()
      if (error) throw error
      return data
    }
  },

  // ==================== NOTIFICATIONS ====================
  notifications: {
    async getByUser(userId: string) {
      const { data, error } = await supabase.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
    async markAsRead(notificationId: string) {
      const { data, error } = await supabase.from('notifications').update({ is_read: true }).eq('id', notificationId).select()
      if (error) throw error
      return data
    }
  }
}