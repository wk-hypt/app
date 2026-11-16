import { ParkingPasses } from '../models/parking_passes';
import { Penalties } from '../models/penalties';
import { TransactionType } from '../models/transactions';
import { Wallet } from '../models/wallets';
import { isVipZoneName, PARKING_FEE_WITH_PASS, PARKING_FEE_WITHOUT_PASS, PASS_FEE, UNREGISTERED_PENALTY } from '../rules/parkingFees';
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
    pass: PASS_FEE,
    penalty: UNREGISTERED_PENALTY,
    topUp: PASS_FEE,
  },

  async walletBalance(studentId: string) {
    const wallet = await api.wallets.getByStudent(studentId);
    return Number(wallet?.balance ?? 0);
  },

  async topUp(studentId: string, amount: number) {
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
    });
    return Number(updated[0]?.balance ?? balance);
  },

  async payForPass(studentId: string, passId: string, amount: number) {
    return chargeWallet(studentId, amount, 'pass_fee', passId, { pass_id: passId });
  },

  async payPenaltyByQr(studentId: string, qr: string) {
    const penalty = await api.penalties.getByQr(qr.trim());
    if (!penalty) throw new Error('This QR is not a penalty.');
    if (penalty.student_id !== studentId) throw new Error('This penalty belongs to another student.');
    if (penalty.status === 'paid') throw new Error('This penalty is already paid.');
    await chargeWallet(studentId, Number(penalty.amount), 'penalty_fine', penalty.id, { penalty_id: penalty.id });
    const rows = await api.penalties.update(penalty.id, { status: 'paid' });
    return rows[0];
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

  async issueUnregisteredPenalty(plateNumber: string, staffId: string, remarks?: string): Promise<Penalties> {
    const car = await api.vehicles.getByPlate(plateNumber);
    if (!car) throw new Error('This plate is not registered to a student.');
    const open = await api.parking_logs.getOpenByVehicle(car.id);
    if (open) throw new Error('This vehicle is already registered as parked. No penalty.');
    const issued = await api.penalties.create({
      student_id: car.student_id,
      issued_by_staff_id: staffId,
      qr_code_hash: `PEN-${Date.now()}-${car.plate_number.replace(/\s/g, '')}`,
      reason: remarks?.trim() || 'Did not register parking',
      amount: UNREGISTERED_PENALTY,
      status: 'unpaid',
      plate_number: car.plate_number,
    });
    try {
      await api.notifications.create({
        student_id: car.student_id,
        title: 'Parking penalty',
        body: `RM ${UNREGISTERED_PENALTY.toFixed(2)} for ${car.plate_number}. Scan the QR in Wallet to pay.`,
      });
    } catch (error) {
      console.log(error);
    }
    await recordAudit(staffId, 'Penalty issued', issued.id, `${issued.plate_number} RM ${Number(issued.amount).toFixed(2)} ${issued.qr_code_hash}`);
    return issued;
  },

  async markPenaltyPaid(penaltyId: string) {
    const rows = await api.penalties.update(penaltyId, { status: 'paid' });
    return rows[0];
  },
};
