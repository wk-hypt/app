import { Penalties } from '../../models/penalties'
import { joinPenaltyReason, penaltyReasonParts } from '../../rules/penaltyNotice'
import { ViolationType } from '../../rules/violations'
import { api } from '../../services/api'
import { recordAudit, requireStaff } from './access'

export const penaltyController = {
  async issue(plateNumber: string, staffId: string, violation: ViolationType, issuedAt: string, remarks?: string, onDuty = true): Promise<Penalties> {
    await requireStaff(staffId)
    if (!onDuty) throw new Error('Go on duty before issuing a penalty.')
    const plate = plateNumber.trim().toUpperCase()
    const car = await api.vehicles.getByPlate(plate)
    const reason = joinPenaltyReason(violation.label, remarks ?? '')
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

  async updateUnpaid(penaltyId: string, plateNumber: string, remarks: string) {
    const row = await api.penalties.getById(penaltyId)
    if (row.status === 'paid') throw new Error('A paid penalty cannot be changed.')
    const plate = plateNumber.trim().toUpperCase()
    if (!plate) throw new Error('Enter a plate.')
    const { violation } = penaltyReasonParts(row.reason)
    const rows = await api.penalties.update(penaltyId, { plate_number: plate, reason: joinPenaltyReason(violation, remarks) })
    return rows[0]
  },

  async removeUnpaid(penaltyId: string) {
    await api.penalties.getById(penaltyId)
    await api.penalties.remove(penaltyId)
  },
}
