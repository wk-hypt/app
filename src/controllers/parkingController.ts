import { ParkingPasses } from '../models/parking_passes';
import { Penalties } from '../models/penalties';
import { TransactionType } from '../models/transactions';
import { Wallet } from '../models/wallets';
import { isVipZoneName, PARKING_FEE_WITH_PASS, PARKING_FEE_WITHOUT_PASS, PENALTY_AMOUNT } from '../rules/parkingFees';
import { PENALTY_NOTICE_QR, noticeViolation, penaltyMatchesViolation } from '../rules/penaltyNotice';
import { ViolationType } from '../rules/violations';
import { api } from '../services/api';
import { recordAudit } from './dashboardController';
import { assertVipStudentRoom } from './passController';

function hasActivePass(passes: ParkingPasses[]) {
  const now = Date.now();
  return passes.some((pass) => {
    if (pass.status !== 'Approved & Active') return false;
    return new Date(pass.valid_until).getTime() >= now;
  });
}

export function parkingFeeFor(passes: ParkingPasses[]) {
  return hasActivePass(passes) ? PARKING_FEE_WITH_PASS : PARKING_FEE_WITHOUT_PASS;
}

async function ensureWallet(studentId: string): Promise<Wallet> {
  const existing = await api.wallets.getByStudent(studentId);
  if (existing) return existing;
  return api.wallets.create({ student_id: studentId, balance: 0 });
}

async function chargeWallet(
  studentId: string,
  amount: number,
  type: TransactionType,
  referenceId?: string,
  link?: { pass_id?: string; penalty_id?: string; parking_log_id?: string },
) {
  const wallet = await ensureWallet(studentId);
  const balance = Number(wallet.balance);
  if (balance < amount) {
    throw new Error(`Not enough wallet balance. This costs RM ${amount.toFixed(2)}. You have RM ${balance.toFixed(2)}.`);
  }
  const updated = await api.wallets.update(wallet.id, { balance: balance - amount });
  await api.transactions.create({
    wallet_id: wallet.id,
    amount,
    type,
    status: 'completed',
    reference_id: referenceId ?? null,
    pass_id: link?.pass_id ?? null,
    penalty_id: link?.penalty_id ?? null,
    parking_log_id: link?.parking_log_id ?? null,
  });
  return updated[0];
}

async function shiftOccupied(zoneId: string, delta: number) {
  const zone = await api.parking_zones.getById(zoneId);
  const next = Math.max(0, Number(zone.occupied_slots || 0) + delta);
  await api.parking_zones.update(zoneId, { occupied_slots: next });
}

export const parkingController = {
  fees: {
    withPass: PARKING_FEE_WITH_PASS,
    withoutPass: PARKING_FEE_WITHOUT_PASS,
    penalty: PENALTY_AMOUNT,
  },

  async walletBalance(studentId: string) {
    const wallet = await api.wallets.getByStudent(studentId);
    return Number(wallet?.balance ?? 0);
  },

  async topUp(studentId: string, amount: number, cardNumber: string) {
    const digits = cardNumber.replace(/\s/g, '');
    if (!/^\d{13,19}$/.test(digits)) throw new Error('Enter a card number of 13 to 19 digits.');
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) throw new Error('Enter a top-up amount greater than 0.');
    const wallet = await ensureWallet(studentId);
    const balance = Number(wallet.balance) + value;
    const updated = await api.wallets.update(wallet.id, { balance });
    await api.transactions.create({
      wallet_id: wallet.id,
      amount: value,
      type: 'topup',
      status: 'completed',
      pass_id: null,
      penalty_id: null,
      parking_log_id: null,
    });
    return Number(updated[0]?.balance ?? balance);
  },

  async payForPass(studentId: string, passId: string, amount: number) {
    return chargeWallet(studentId, amount, 'pass_fee', passId, { pass_id: passId });
  },

  async unpaidPenalties(studentId: string) {
    const rows = await api.penalties.getByStudent(studentId);
    return rows.filter((penalty) => penalty.status !== 'paid');
  },

  async noticePenalties(studentId: string, qr: string) {
    const code = qr.trim();
    const violation = noticeViolation(code);
    if (code !== PENALTY_NOTICE_QR && !violation) return null;
    const unpaid = await this.unpaidPenalties(studentId);
    const matched = violation ? unpaid.filter((penalty) => penaltyMatchesViolation(penalty.reason, violation)) : unpaid;
    if (matched.length === 0) {
      throw new Error(violation ? `No unpaid ${violation.label.toLowerCase()} fine on this account.` : 'No unpaid penalty on this account.');
    }
    const amount = matched.reduce((sum, penalty) => sum + Number(penalty.amount), 0);
    return { penalties: matched, amount, count: matched.length, label: violation?.label ?? 'Penalty' };
  },

  async amountForNotice(studentId: string, qr: string) {
    const notice = await this.noticePenalties(studentId, qr);
    if (notice) return { amount: notice.amount, count: notice.count, label: notice.label, shared: true };
    const penalty = await api.penalties.getByQr(qr.trim());
    if (!penalty) throw new Error('This QR is not a penalty.');
    if (penalty.student_id !== studentId) throw new Error('This penalty belongs to another student.');
    if (penalty.status === 'paid') throw new Error('This penalty is already paid.');
    return { amount: Number(penalty.amount), count: 1, label: penalty.reason, shared: false };
  },

  async payPenaltyByQr(studentId: string, qr: string) {
    const notice = await this.noticePenalties(studentId, qr);
    if (notice) {
      let paid = 0;
      for (const penalty of notice.penalties) {
        await chargeWallet(studentId, Number(penalty.amount), 'penalty_fine', penalty.id, { penalty_id: penalty.id });
        await api.penalties.update(penalty.id, { status: 'paid' });
        paid += Number(penalty.amount);
      }
      return { amount: paid, count: notice.count };
    }
    const penalty = await api.penalties.getByQr(qr.trim());
    if (!penalty) throw new Error('This QR is not a penalty.');
    if (penalty.student_id !== studentId) throw new Error('This penalty belongs to another student.');
    if (penalty.status === 'paid') throw new Error('This penalty is already paid.');
    await chargeWallet(studentId, Number(penalty.amount), 'penalty_fine', penalty.id, { penalty_id: penalty.id });
    await api.penalties.update(penalty.id, { status: 'paid' });
    return { amount: Number(penalty.amount), count: 1 };
  },

  async openSession(studentId: string) {
    return api.parking_logs.getOpenByStudent(studentId);
  },

  async registerParking(studentId: string, vehicleId: string, zoneId: string) {
    const open = await api.parking_logs.getOpenByStudent(studentId);
    if (open) throw new Error('You already have a parking session. Exit before registering again.');
    const zone = await api.parking_zones.getById(zoneId);
    const available = Math.max(0, Number(zone.total_slots || 0) - Number(zone.occupied_slots || 0));
    if (available <= 0) throw new Error('This zone is full.');
    if (isVipZoneName(zone.zone_name)) await assertVipStudentRoom(studentId);
    const log = await api.parking_logs.register({ student_id: studentId, vehicle_id: vehicleId, zone_id: zoneId });
    await shiftOccupied(zoneId, 1);
    return log;
  },

  async exitParking(studentId: string) {
    const open = await api.parking_logs.getOpenByStudent(studentId);
    if (!open) throw new Error('You have not registered a parking session.');
    const passes = await api.parking_passes.getByUser(studentId);
    const fee = parkingFeeFor(passes);
    await chargeWallet(studentId, fee, 'parking', open.id, { parking_log_id: open.id });
    await api.parking_logs.exit(open.id, fee);
    await shiftOccupied(open.zone_id, -1);
    return { fee, discounted: fee === PARKING_FEE_WITH_PASS };
  },

  cancelWindowMs: 15 * 60 * 1000,

  canCancelParking(parkedAt?: string, now = Date.now()) {
    const started = parkedAt ? new Date(parkedAt).getTime() : Number.NaN;
    return Number.isFinite(started) && now - started <= this.cancelWindowMs;
  },

  async cancelParking(studentId: string) {
    const open = await api.parking_logs.getOpenByStudent(studentId);
    if (!open) throw new Error('You have not registered a parking session.');
    if (!this.canCancelParking(open.parked_at)) {
      throw new Error('The 15-minute cancel window has passed. Exit and pay instead.');
    }
    await api.parking_logs.remove(open.id);
    await shiftOccupied(open.zone_id, -1);
  },

  async issuePenalty(plateNumber: string, staffId: string, violation: ViolationType, issuedAt: string, remarks?: string): Promise<Penalties> {
    try {
      await api.staff.getByStaffId(staffId);
    } catch {
      throw new Error('The signed-in account must be a staff member.');
    }
    const plate = plateNumber.trim().toUpperCase();
    const car = await api.vehicles.getByPlate(plate);
    const reason = remarks?.trim() ? `${violation.label}. ${remarks.trim()}` : violation.label;
    const issued = await api.penalties.create({
      student_id: car?.student_id ?? null,
      issued_by_staff_id: staffId,
      qr_code_hash: `PEN-${Date.now()}-${plate.replace(/\s/g, '')}`,
      reason,
      amount: violation.amount,
      status: 'unpaid',
      plate_number: plate,
      issued_at: issuedAt,
    });
    await recordAudit(staffId, 'Penalty issued', issued.id, `${issued.plate_number} ${violation.label} RM ${Number(issued.amount).toFixed(2)} ${issued.qr_code_hash}`);
    return issued;
  },

  async markPenaltyPaid(penaltyId: string) {
    const rows = await api.penalties.update(penaltyId, { status: 'paid' });
    return rows[0];
  },

  async updateUnpaidPenalty(penaltyId: string, plateNumber: string, reason: string) {
    const row = await api.penalties.getById(penaltyId);
    if (row.status === 'paid') throw new Error('A paid penalty cannot be changed.');
    const plate = plateNumber.trim().toUpperCase();
    const text = reason.trim();
    if (!plate || !text) throw new Error('Enter a plate and a reason.');
    const rows = await api.penalties.update(penaltyId, { plate_number: plate, reason: text });
    return rows[0];
  },

  async removeUnpaidPenalty(penaltyId: string) {
    const row = await api.penalties.getById(penaltyId);
    if (row.status === 'paid') throw new Error('A paid penalty cannot be removed.');
    await api.penalties.remove(penaltyId);
  },

  async removeTransaction(transactionId: string) {
    const row = await api.transactions.getById(transactionId);
    const wallet = await api.wallets.getById(row.wallet_id);
    const amount = Number(row.amount);
    const balance = Number(wallet.balance);
    const next = row.type === 'topup' ? balance - amount : balance + amount;
    if (next < 0) throw new Error('Removing this top-up would make the wallet negative.');
    await api.wallets.update(wallet.id, { balance: next });
    await api.transactions.remove(transactionId);
    return next;
  },
};
