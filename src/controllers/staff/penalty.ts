import { Penalties } from '../../models/penalties'
import { ViolationType } from '../../rules/violations'
import { api } from '../../services/api'
import { recordAudit, requireStaff } from './access'

export const penaltyController = {
  async issue(plateNumber: string, staffId: string, violation: ViolationType, issuedAt: string, remarks?: string): Promise<Penalties> {
    await requireStaff(staffId)
    const plate = plateNumber.trim().toUpperCase()
    const car = await api.vehicles.getByPlate(plate)
    const reason = remarks?.trim() ? `${violation.label}. ${remarks.trim()}` : violation.label
    const issued = await api.penalties.create({
      student_id: car?.student_id ?? null,
      issued_by_staff_id: staffId,
      qr_code_hash: `PEN-${Date.now()}-${plate.replace(/\s/g, '')}`,
      reason,
      amount: violation.amount,
      status: 'unpaid',
      plate_number: plate,
      issued_at: issuedAt,
    })
    await recordAudit(staffId, 'Penalty issued', issued.id, `${issued.plate_number} ${violation.label} RM ${Number(issued.amount).toFixed(2)} ${issued.qr_code_hash}`)
    return issued
  },

  async updateUnpaid(penaltyId: string, plateNumber: string, reason: string) {
    const row = await api.penalties.getById(penaltyId)
    if (row.status === 'paid') throw new Error('A paid penalty cannot be changed.')
    const plate = plateNumber.trim().toUpperCase()
    const text = reason.trim()
    if (!plate || !text) throw new Error('Enter a plate and a reason.')
    const rows = await api.penalties.update(penaltyId, { plate_number: plate, reason: text })
    return rows[0]
  },

  async removeUnpaid(penaltyId: string) {
    const row = await api.penalties.getById(penaltyId)
    if (row.status === 'paid') throw new Error('A paid penalty cannot be removed.')
    await api.penalties.remove(penaltyId)
  },
}
