import { FAKE_TOP_UP, PARKING_FEE_WITH_PASS, PARKING_FEE_WITHOUT_PASS, PASS_FEE, UNREGISTERED_PENALTY } from '../constants/parkingFees';
import { api } from '../services/api';
import { Pass } from '../types/parking_passes';
import { Penalties } from '../types/penalties';
import { TransactionType } from '../types/transactions';
import { Wallet } from '../types/wallets';

function hasActivePass(passes: Pass[]) {
  const now = Date.now();
  return passes.some((pass) => {
    if (pass.status !== 'Approved & Active') return false;
    return new Date(pass.valid_until).getTime() >= now;
  });
}

export function parkingFeeFor(passes: Pass[]) {
  return hasActivePass(passes) ? PARKING_FEE_WITH_PASS : PARKING_FEE_WITHOUT_PASS;
}

async function ensureWallet(studentId: string): Promise<Wallet> {
  const existing = await api.wallets.getByStudent(studentId);
  if (existing) return existing;
  return api.wallets.create({ student_id: studentId, balance: 0 });
}

async function chargeWallet(studentId: string, amount: number, type: TransactionType, referenceId?: string) {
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
  });
  return updated[0];
}

async function shiftOccupied(zoneId: string, delta: number) {
  const zone = await api.parkingZones.getById(zoneId);
  const next = Math.max(0, Number(zone.occupied_slots || 0) + delta);
  await api.parkingZones.update(zoneId, { occupied_slots: next });
}

export const parkingController = {
  fees: {
    withPass: PARKING_FEE_WITH_PASS,
    withoutPass: PARKING_FEE_WITHOUT_PASS,
    pass: PASS_FEE,
    penalty: UNREGISTERED_PENALTY,
    topUp: FAKE_TOP_UP,
  },

  async walletBalance(studentId: string) {
    const wallet = await api.wallets.getByStudent(studentId);
    return Number(wallet?.balance ?? 0);
  },

  async topUp(studentId: string) {
    const wallet = await ensureWallet(studentId);
    const balance = Number(wallet.balance) + FAKE_TOP_UP;
    const updated = await api.wallets.update(wallet.id, { balance });
    await api.transactions.create({
      wallet_id: wallet.id,
      amount: FAKE_TOP_UP,
      type: 'topup',
      status: 'completed',
    });
    return Number(updated[0]?.balance ?? balance);
  },

  async payForPass(studentId: string) {
    return chargeWallet(studentId, PASS_FEE, 'pass_fee');
  },

  async openSession(studentId: string) {
    return api.parkingLogs.getOpenByStudent(studentId);
  },

  async registerParking(studentId: string, vehicleId: string, zoneId: string) {
    const open = await api.parkingLogs.getOpenByStudent(studentId);
    if (open) throw new Error('You already have a parking session. Exit before registering again.');
    const zone = await api.parkingZones.getById(zoneId);
    const available = Math.max(0, Number(zone.total_slots || 0) - Number(zone.occupied_slots || 0));
    if (available <= 0) throw new Error('This zone is full.');
    const log = await api.parkingLogs.register({ student_id: studentId, vehicle_id: vehicleId, zone_id: zoneId });
    await shiftOccupied(zoneId, 1);
    return log;
  },

  async exitParking(studentId: string) {
    const open = await api.parkingLogs.getOpenByStudent(studentId);
    if (!open) throw new Error('You have not registered a parking session.');
    const passes = await api.passes.getByUser(studentId);
    const fee = parkingFeeFor(passes);
    await chargeWallet(studentId, fee, 'parking', open.id);
    await api.parkingLogs.exit(open.id, fee);
    await shiftOccupied(open.zone_id, -1);
    return { fee, discounted: fee === PARKING_FEE_WITH_PASS };
  },

  async issueUnregisteredPenalty(plateNumber: string, staffId: string): Promise<Penalties> {
    const car = await api.cars.getByPlate(plateNumber);
    if (!car) throw new Error('This plate is not registered to a student.');
    const open = await api.parkingLogs.getOpenByVehicle(car.id);
    if (open) throw new Error('This vehicle is already registered as parked. No penalty.');
    return api.penalties.create({
      student_id: car.student_id,
      issued_by_staff_id: staffId,
      qr_code_hash: `PEN-${Date.now()}-${car.plate_number}`,
      reason: 'Did not register parking',
      amount: UNREGISTERED_PENALTY,
      status: 'unpaid',
      plate_number: car.plate_number,
    });
  },

  async markPenaltyPaid(penaltyId: string) {
    const rows = await api.penalties.update(penaltyId, { status: 'paid' });
    return rows[0];
  },
};
