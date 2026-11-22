export const PARKING_FEE_WITH_PASS = 2;
export const PARKING_FEE_WITHOUT_PASS = 5;
export const MONTHLY_PASS_FEE = 30;
export const YEARLY_PASS_FEE = 70;
export const PASS_FEE_PER_30_DAYS = 20;
export const PENALTY_AMOUNT = 50;
export const CAMPUS_PASS_LIMIT = 500;
export const VIP_STUDENT_LIMIT = 20;

export function isVipZoneName(name: string) {
  return name.trim().toUpperCase().startsWith('VIP');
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
