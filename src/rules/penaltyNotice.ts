import { VIOLATIONS, ViolationType } from './violations';

export const PENALTY_NOTICE_QR = 'CAMPUS-PARKING-PENALTY';

export function penaltyNoticeCode(violationId: string) {
  return `${PENALTY_NOTICE_QR}:${violationId}`;
}

export function noticeViolation(qr: string): ViolationType | null {
  const code = qr.trim();
  if (!code.startsWith(`${PENALTY_NOTICE_QR}:`)) return null;
  const id = code.slice(PENALTY_NOTICE_QR.length + 1);
  return VIOLATIONS.find((item) => item.id === id) ?? null;
}

export function penaltyMatchesViolation(reason: string, violation: ViolationType) {
  return reason === violation.label || reason.startsWith(`${violation.label}.`) || reason.startsWith(`${violation.label}:`);
}

export function penaltyReasonParts(reason: string) {
  const violation = VIOLATIONS.find((item) => penaltyMatchesViolation(reason, item));
  if (!violation) return { violation: reason.trim(), remarks: '' };
  const dot = `${violation.label}.`;
  const colon = `${violation.label}:`;
  const remarks = reason.startsWith(dot)
    ? reason.slice(dot.length).trim()
    : reason.startsWith(colon)
      ? reason.slice(colon.length).trim()
      : '';
  return { violation: violation.label, remarks };
}

export function joinPenaltyReason(violation: string, remarks: string) {
  const note = remarks.trim();
  return note ? `${violation}. ${note}` : violation;
}

export function penaltyNoticeImage(violationId: string, size = 280) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(penaltyNoticeCode(violationId))}`;
}
