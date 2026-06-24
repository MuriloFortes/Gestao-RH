import {
  addDays,
  differenceInDays,
  isBefore,
  isSameDay,
  isWithinInterval,
  parseISO,
  startOfDay,
  subDays,
} from 'date-fns'

export function todayISO(): string {
  return startOfDay(new Date()).toISOString().split('T')[0]
}

export function daysFromToday(days: number): string {
  return addDays(startOfDay(new Date()), days).toISOString().split('T')[0]
}

export function daysAgo(days: number): string {
  return subDays(startOfDay(new Date()), days).toISOString().split('T')[0]
}

export function getOverdueDays(dueDate: string, status: string): number {
  if (status === 'pago') return 0
  const due = startOfDay(parseISO(dueDate))
  const today = startOfDay(new Date())
  if (!isBefore(due, today)) return 0
  return differenceInDays(today, due)
}

export function isDueToday(dateStr: string): boolean {
  return isSameDay(parseISO(dateStr), new Date())
}

export function isDueWithinDays(dateStr: string, days: number): boolean {
  const date = startOfDay(parseISO(dateStr))
  const today = startOfDay(new Date())
  const end = addDays(today, days)
  return isWithinInterval(date, { start: today, end }) || isBefore(date, today)
}

export function isOverdue(dateStr: string, status: string): boolean {
  if (status === 'pago' || status === 'realizado' || status === 'recebida') return false
  return isBefore(startOfDay(parseISO(dateStr)), startOfDay(new Date()))
}

export function isDueSoon(dateStr: string, days = 7): boolean {
  const date = startOfDay(parseISO(dateStr))
  const today = startOfDay(new Date())
  const end = addDays(today, days)
  return !isBefore(date, today) && !isBefore(end, date)
}

export function getLast30DaysRange(): { start: string; end: string } {
  return {
    start: daysAgo(29),
    end: todayISO(),
  }
}
