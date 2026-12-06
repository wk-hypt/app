export const PARKING_FEE_PER_HOUR = 1;
export const PARKING_FEE_WITH_PASS = 2;
export const PARKING_FEE_WITHOUT_PASS = 5;
export const PARKING_FEE_AFTER_24_HOURS = 10;
export const PARKING_FEE_AFTER_48_HOURS = 15;

const HOUR_MS = 60 * 60 * 1000;

export function parkingStayFee(hasPass: boolean, parkedAt: string, now = Date.now()) {
  const started = new Date(parkedAt).getTime();
  const elapsed = Number.isFinite(started) ? Math.max(0, now - started) : 0;
  const hours = Math.max(1, Math.ceil(elapsed / HOUR_MS));
  const cap = elapsed > 48 * HOUR_MS
    ? PARKING_FEE_AFTER_48_HOURS
    : elapsed > 24 * HOUR_MS
      ? PARKING_FEE_AFTER_24_HOURS
      : hasPass
        ? PARKING_FEE_WITH_PASS
        : PARKING_FEE_WITHOUT_PASS;
  return Math.min(hours * PARKING_FEE_PER_HOUR, cap);
}

export function vehicleHeldPass(
  passes: { vehicle_id: string; status: string; valid_from?: string; valid_until?: string }[],
  vehicleId: string,
  parkedAt = Date.now(),
  now = Date.now(),
) {
  if (!vehicleId) return false;
  return passes.some((pass) => {
    if (pass.vehicle_id !== vehicleId) return false;
    if (pass.status !== 'Approved & Active') return false;
    const from = new Date(pass.valid_from || '').getTime();
    const until = new Date(pass.valid_until || '').getTime();
    return Number.isFinite(from) && Number.isFinite(until) && from <= parkedAt && until >= now;
  });
}
export const MONTHLY_PASS_FEE = 30;
export const YEARLY_PASS_FEE = 70;
export const PASS_FEE_PER_30_DAYS = 20;
export const PENALTY_AMOUNT = 50;
export const CAMPUS_PASS_LIMIT = 500;
export const VIP_STUDENT_LIMIT = 20;

export function isVipZoneName(name: string) {
  return /\bVIP\b/i.test(name.trim());
}

export function semesterPassFee(from: string, until: string) {
  const start = new Date(from.includes('T') ? from : `${from}T00:00:00`);
  const end = new Date(until.includes('T') ? until : `${until}T00:00:00`);
  const days = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  if (!Number.isFinite(days) || days <= 0) {
    throw new Error('Semester end date must be after the start date.');
  }
  return Math.ceil(days / 30) * PASS_FEE_PER_30_DAYS;
}

export function passFeeFor(passType: string, from?: string, until?: string) {
  if (passType === 'Semester' || passType.startsWith('Semester')) {
    return semesterPassFee(from || '', until || '');
  }
  if (passType === 'Yearly' || passType.startsWith('Yearly')) return YEARLY_PASS_FEE;
  return MONTHLY_PASS_FEE;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function formatPassDate(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value.slice(0, 10);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function calendarDaysLeft(validUntil: string, now = Date.now()) {
  const end = new Date(validUntil);
  if (!Number.isFinite(end.getTime())) return 0;
  const today = new Date(now);
  const endDay = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((endDay - todayDay) / DAY_MS);
}

export function calendarMonthsLeft(validUntil: string, now = Date.now()) {
  const end = new Date(validUntil);
  const today = new Date(now);
  if (!Number.isFinite(end.getTime())) return 0;
  let months = (end.getFullYear() - today.getFullYear()) * 12 + (end.getMonth() - today.getMonth());
  if (end.getDate() < today.getDate()) months -= 1;
  return Math.max(0, months);
}

function monthlyDayRefund(days: number) {
  if (days >= 30) return 20;
  if (days === 15) return 10;
  if (days > 15) return 15;
  return 0;
}

export function passCancelRefund(validUntil: string | undefined, passType = '', now = Date.now()) {
  if (!validUntil) return { days: 0, months: 0, amount: 0 };
  const days = calendarDaysLeft(validUntil, now);
  if (passType === 'Yearly' || passType.startsWith('Yearly')) {
    const months = Math.min(12, calendarMonthsLeft(validUntil, now));
    const amount = months <= 1 ? 0 : 65 - (12 - months) * 6;
    return { days, months, amount };
  }
  if (passType === 'Semester' || passType.startsWith('Semester')) {
    const months = Math.floor(days / 30);
    const remainder = days % 30;
    const monthSum = months * 20;
    return { days, months, amount: monthSum + monthlyDayRefund(months > 0 ? remainder : days) };
  }
  return { days, months: 0, amount: monthlyDayRefund(days) };
}
