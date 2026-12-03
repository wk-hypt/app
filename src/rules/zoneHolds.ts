import { ZoneHold } from '../models/zone_holds'

export function dateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function todayKey(now = new Date()) {
  return dateKey(now)
}

export function eachDay(start: string, end: string) {
  const [startYear, startMonth, startDay] = start.slice(0, 10).split('-').map(Number)
  const [endYear, endMonth, endDay] = end.slice(0, 10).split('-').map(Number)
  const cursor = new Date(startYear, startMonth - 1, startDay)
  const last = new Date(endYear, endMonth - 1, endDay)
  const days: string[] = []
  while (cursor.getTime() <= last.getTime() && days.length < 3660) {
    days.push(dateKey(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return days
}

export function holdCovers(start: string, end: string, day: string) {
  return start.slice(0, 10) <= day && day <= end.slice(0, 10)
}

export function heldOnDay(holds: Pick<ZoneHold, 'zone_id' | 'start_date' | 'end_date' | 'quantity'>[], zoneId: string, day: string) {
  return holds.reduce((sum, hold) => {
    if (hold.zone_id !== zoneId || !holdCovers(hold.start_date, hold.end_date, day)) return sum
    return sum + (Number(hold.quantity) || 0)
  }, 0)
}

export function tightestFree(holds: Pick<ZoneHold, 'start_date' | 'end_date' | 'quantity'>[], capacity: number, start: string, end: string) {
  let free = capacity
  for (const day of eachDay(start, end)) {
    const used = holds.reduce((sum, hold) => sum + (holdCovers(hold.start_date, hold.end_date, day) ? Number(hold.quantity) || 0 : 0), 0)
    free = Math.min(free, capacity - used)
  }
  return free
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function dayIsClosed(held: number, capacity: number) {
  return held * 2 > capacity
}

export function dayLabel(day: string) {
  const [, month, date] = day.slice(0, 10).split('-')
  return `${Number(date)} ${MONTHS[Number(month) - 1] || ''}`.trim()
}

export function firstClosedDay(holds: Pick<ZoneHold, 'zone_id' | 'start_date' | 'end_date' | 'quantity'>[], zoneId: string, capacity: number, start: string, end: string) {
  for (const day of eachDay(start, end)) {
    if (dayIsClosed(heldOnDay(holds, zoneId, day), capacity)) return day
  }
  return null
}

export function peakHeld(holds: Pick<ZoneHold, 'start_date' | 'end_date' | 'quantity'>[]) {
  const days = new Set<string>()
  for (const hold of holds) {
    for (const day of eachDay(hold.start_date, hold.end_date)) days.add(day)
  }
  let peak = 0
  for (const day of days) {
    const used = holds.reduce((sum, hold) => sum + (holdCovers(hold.start_date, hold.end_date, day) ? Number(hold.quantity) || 0 : 0), 0)
    peak = Math.max(peak, used)
  }
  return peak
}
