import { ParkingPasses, PassType } from '../../models/parking_passes'
import { passFeeFor } from '../../rules/parkingFees'
import { api } from '../../services/api'
import { parkingController } from '../student/parking'
import { assertCampusPassRoom, rejectPendingWhileHolding, settleExpiredPasses } from '../student/pass'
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
    const hidden = new Set<string>()
    const studentIds = [...new Set(rows.map((row) => row.student_id))]
    for (const studentId of studentIds) {
      const own = await rejectPendingWhileHolding(await settleExpiredPasses(await api.parking_passes.getByUser(studentId)))
      own.filter((pass) => pass.status === 'Rejected' && rows.some((row) => row.id === pass.id)).forEach((pass) => hidden.add(pass.id))
    }
    return Promise.all(rows.filter((pass) => !hidden.has(pass.id)).map((pass) => this.toView(pass)))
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

    const own = await settleExpiredPasses(await api.parking_passes.getByUser(pass.student_id))
    const alreadyHolding = own.find((row) => row.id !== passId && row.status === 'Approved & Active' && new Date(row.valid_until).getTime() >= Date.now())
    if (alreadyHolding) {
      const pending = own.filter((row) => row.status === 'Pending')
      await Promise.all(pending.map((row) => api.parking_passes.updateStatus(row.id, 'Rejected')))
      throw new Error('This student already holds a pass. The application was rejected.')
    }

    await assertCampusPassRoom()
    const fee = passFeeFor(pass.pass_type, pass.valid_from, pass.valid_until)
    const wallet = await api.wallets.getByStudent(pass.student_id)
    if (!wallet) throw new Error('This student has not activated a wallet.')
    const balance = Number(wallet.balance)
    if (balance < fee) {
      throw new Error(`Not enough balance. Pass costs RM ${fee.toFixed(2)}.`)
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
    const others = (await api.parking_passes.getByUser(pass.student_id)).filter((row) => row.id !== passId && row.status === 'Pending')
    await Promise.all(others.map((row) => api.parking_passes.updateStatus(row.id, 'Rejected')))
    await recordAudit(staffId, 'Pass approved', passId, `RM ${fee.toFixed(2)} charged to ${pass.student_id}${others.length ? `. ${others.length} other application${others.length === 1 ? '' : 's'} rejected` : ''}`)
    return updated
  },

  async remove(passId: string) {
    const pass = await api.parking_passes.getById(passId)
    if (pass.status === 'Pending') throw new Error('A pending application can only be cancelled.')
    if (pass.status !== 'Approved & Active' && pass.status !== 'Rejected') {
      throw new Error('Only an approved or rejected pass can be deleted.')
    }
    const wallet = await api.wallets.getByStudent(pass.student_id)
    if (wallet) {
      const linked = (await api.transactions.getByWallet(wallet.id)).filter((row) => row.pass_id === passId)
      await Promise.all(linked.map((row) => api.transactions.update(row.id, { pass_id: null })))
    }
    return api.parking_passes.remove(passId)
  },
}
