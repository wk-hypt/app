import { ParkingPasses, PassType } from '../../models/parking_passes'
import { passFeeFor } from '../../rules/parkingFees'
import { api } from '../../services/api'
import { parkingController } from '../student/parking'
import { assertCampusPassRoom } from '../student/pass'
import { recordAudit, requireStaff } from './access'

export interface PendingPassView {
  pass: ParkingPasses
  studentName: string
  studentId: string
  plateNumber: string
  carModel?: string
  roadTaxUrl?: string
}

function passLength(passType: PassType) {
  if (passType === 'Semester') return 120
  if (passType === 'Yearly') return 365
  return 30
}

async function vehicleFor(vehicleId: string) {
  try {
    return await api.vehicles.getById(vehicleId)
  } catch {
    return null
  }
}

export const passController = {
  async pending(): Promise<PendingPassView[]> {
    const rows = await api.parking_passes.getByStatus('Pending')
    return Promise.all(rows.map((pass) => this.toView(pass)))
  },

  async toView(pass: ParkingPasses): Promise<PendingPassView> {
    const [student, car] = await Promise.all([
      api.students.checkExists(pass.student_id),
      vehicleFor(pass.vehicle_id),
    ])
    return {
      pass,
      studentName: student?.full_name || 'Unknown student',
      studentId: student?.student_id || pass.student_id,
      plateNumber: car?.plate_number || '',
      carModel: car?.car_model,
      roadTaxUrl: car?.road_tax_url,
    }
  },

  async decide(passId: string, status: 'Approved & Active' | 'Rejected', staffId: string, feedback?: string) {
    await requireStaff(staffId)
    const pass = await api.parking_passes.getById(passId)
    if (pass.status !== 'Pending') throw new Error('This application is no longer pending.')

    if (status === 'Rejected') {
      const reason = feedback?.trim()
      if (!reason) throw new Error('A rejection reason is required.')
      const updated = await api.parking_passes.updateStatus(passId, 'Rejected')
      await recordAudit(staffId, 'Pass rejected', passId, reason)
      return updated
    }

    await assertCampusPassRoom()
    const fee = passFeeFor(pass.pass_type, pass.valid_from, pass.valid_until)
    const wallet = await api.wallets.getByStudent(pass.student_id)
    if (!wallet) throw new Error('This student has not activated a wallet.')
    const balance = Number(wallet.balance)
    if (balance < fee) {
      throw new Error(`Student wallet has RM ${balance.toFixed(2)}. This pass costs RM ${fee.toFixed(2)}.`)
    }
    const start = new Date()
    const end = new Date(start)
    end.setDate(end.getDate() + passLength(pass.pass_type))
    const keepsSemesterDates = pass.pass_type === 'Semester'
    const updated = await api.parking_passes.update(passId, {
      status: 'Approved & Active',
      valid_from: keepsSemesterDates ? pass.valid_from : start.toISOString(),
      valid_until: keepsSemesterDates ? pass.valid_until : end.toISOString(),
    })
    try {
      await parkingController.payForPass(pass.student_id, pass.id, fee)
    } catch (error) {
      await api.parking_passes.updateStatus(passId, 'Pending')
      throw error
    }
    await recordAudit(staffId, 'Pass approved', passId, `RM ${fee.toFixed(2)} charged to ${pass.student_id}`)
    return updated
  },

  async remove(passId: string) {
    return api.parking_passes.remove(passId)
  },
}
