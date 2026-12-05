type Rule = {
  min: number
  max: number
  drop: RegExp
  label: string
}

const rules = {
  name: { min: 2, max: 40, drop: /[^A-Za-z ]/g, label: 'Name' },
  email: { min: 6, max: 80, drop: /[^A-Za-z0-9@._+-]/g, label: 'Email' },
  password: { min: 8, max: 32, drop: /\s/g, label: 'Password' },
  plate: { min: 2, max: 10, drop: /[^A-Za-z0-9 ]/g, label: 'Plate' },
  studentId: { min: 7, max: 7, drop: /[^0-9]/g, label: 'Student ID' },
  staffId: { min: 10, max: 10, drop: /[^ADMIN0-9]/g, label: 'Staff ID' },
  zoneId: { min: 2, max: 8, drop: /[^A-Za-z0-9]/g, label: 'Zone ID' },
  count: { min: 1, max: 4, drop: /[^0-9]/g, label: 'Number' },
  money: { min: 1, max: 7, drop: /[^0-9.]/g, label: 'Amount' },
  card: { min: 13, max: 19, drop: /[^0-9]/g, label: 'Card number' },
  coord: { min: 1, max: 11, drop: /[^0-9.-]/g, label: 'Coordinate' },
  date: { min: 10, max: 10, drop: /[^0-9-]/g, label: 'Date' },
  otp: { min: 6, max: 6, drop: /[^0-9]/g, label: 'Code' },
} as const satisfies Record<string, Rule>

export type FieldKind = keyof typeof rules

export function fieldMax(kind: FieldKind) {
  return rules[kind].max
}

function clean(kind: FieldKind, value: string) {
  const text = kind === 'staffId' ? value.toUpperCase() : value
  return text.replace(new RegExp(rules[kind].drop.source, 'g'), '')
}

export function clip(kind: FieldKind, value: string) {
  const rule = rules[kind]
  let next = clean(kind, value)
  if (kind === 'money') {
    const dot = next.indexOf('.')
    if (dot >= 0) next = `${next.slice(0, dot + 1)}${next.slice(dot + 1).replace(/\./g, '')}`
    const [whole, frac] = next.split('.')
    next = frac == null ? whole.slice(0, 4) : `${whole.slice(0, 4)}.${frac.slice(0, 2)}`
    return next
  }
  if (kind === 'coord') {
    const negative = next.startsWith('-')
    next = next.replace(/-/g, '')
    const dot = next.indexOf('.')
    if (dot >= 0) next = `${next.slice(0, dot + 1)}${next.slice(dot + 1).replace(/\./g, '')}`
    return `${negative ? '-' : ''}${next}`.slice(0, rule.max)
  }
  if (kind === 'plate' || kind === 'zoneId') next = next.toUpperCase()
  return next.slice(0, rule.max)
}

export function limitError(kind: FieldKind, value: string, optional = false) {
  const text = kind === 'staffId' ? value.trim().toUpperCase() : value.trim()
  const rule = rules[kind]
  if (!text && optional) return null
  if (clean(kind, text) !== text) return `${rule.label} contains a character that is not allowed.`
  if (kind === 'money') {
    if (!/^\d{1,4}(\.\d{1,2})?$/.test(text) || Number(text) <= 0 || Number(text) > 9999.99) {
      return 'Amount must be from 0.01 to 9999.99, with at most 2 decimal places.'
    }
    return null
  }
  if (kind === 'count') {
    if (!/^\d{1,4}$/.test(text) || Number(text) < 1 || Number(text) > 9999) {
      return 'Enter a whole number from 1 to 9999.'
    }
    return null
  }
  if (kind === 'card') {
    if (!/^\d{13,19}$/.test(text)) return 'Card number must be 13 to 19 digits.'
    return null
  }
  if (kind === 'coord') {
    if (!/^-?\d{1,3}(\.\d{1,6})?$/.test(text)) return 'Use digits with at most one decimal point.'
    return null
  }
  if (kind === 'email') return emailError(text)
  if (kind === 'password') return passwordError(text)
  if (kind === 'date') return dateError(text)
  if (kind === 'otp' && !/^\d{6}$/.test(text)) return 'Code must be 6 digits.'
  if (kind === 'studentId' && !/^\d{7}$/.test(text)) return 'Student ID must be 7 digits.'
  if (kind === 'staffId' && !/^ADMIN\d{5}$/.test(text)) return 'Staff ID must be ADMIN followed by 5 digits.'
  if (text.length < rule.min || text.length > rule.max) {
    return `${rule.label} must be ${rule.min} to ${rule.max} characters.`
  }
  return null
}

export function plateFormatError(value: string) {
  const plate = value.trim().toUpperCase()
  if (!/^[A-Z]+ \d+$/.test(plate)) return 'Enter a space between the letters and the numbers.'
  return null
}

export function emailError(value: string) {
  const email = value.trim()
  if (email.length < 6 || email.length > 80) return 'Email must be 6 to 80 characters.'
  const at = email.indexOf('@')
  if (at <= 0 || at !== email.lastIndexOf('@') || at === email.length - 1 || /\s/.test(email) || !/^[A-Za-z0-9@._+-]+$/.test(email)) {
    return 'Email can use letters, numbers, @ . _ + - only.'
  }
  return null
}

const PASSWORD_RULE = 'Use 8 to 32 characters, with an uppercase letter, a lowercase letter, a digit, and a special character.'

export function passwordError(value: string, optional = false) {
  const password = value.trim()
  if (!password) return optional ? null : PASSWORD_RULE
  const valid = password.length >= 8
    && password.length <= 32
    && !/\s/.test(password)
    && /[A-Z]/.test(password)
    && /[a-z]/.test(password)
    && /\d/.test(password)
    && /[^A-Za-z0-9]/.test(password)
  return valid ? null : PASSWORD_RULE
}

export function dateError(value: string) {
  const date = value.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Date must be YYYY-MM-DD.'
  const [year, month, day] = date.split('-').map(Number)
  const parsed = new Date(year, month - 1, day)
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) {
    return 'Date must be YYYY-MM-DD.'
  }
  return null
}
