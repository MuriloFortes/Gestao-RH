import type { TimeRecord, TimeRecordEntry } from '@/types'
import { generateId } from '@/lib/utils'

export function calculateTotalMinutes(entries: TimeRecordEntry[]): number {
  if (entries.length < 2) return 0
  const entrada = entries.find((e) => e.type === 'entrada')?.time
  const almocoSaida = entries.find((e) => e.type === 'almoco_saida')?.time
  const almocoRetorno = entries.find((e) => e.type === 'almoco_retorno')?.time
  const saida = entries.find((e) => e.type === 'saida')?.time
  if (!entrada || !saida) return 0

  const toMin = (t: string) => {
    const [h, m] = t.split(':').map(Number)
    return h * 60 + m
  }

  let total = toMin(saida) - toMin(entrada)
  if (almocoSaida && almocoRetorno) {
    total -= toMin(almocoRetorno) - toMin(almocoSaida)
  }
  return Math.max(0, total)
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h.toString().padStart(2, '0')}h${m.toString().padStart(2, '0')}`
}

export function createTimeRecord(
  companyId: string,
  employeeId: string,
  date: string,
  entries: TimeRecordEntry[],
  observation?: string,
  attachment?: string,
): TimeRecord {
  return {
    id: generateId(),
    companyId,
    employeeId,
    date,
    entries,
    totalMinutes: calculateTotalMinutes(entries),
    observation,
    attachment,
    createdAt: new Date().toISOString(),
  }
}

export function getEmployeeTimeSummary(records: TimeRecord[], employeeId: string, month: number, year: number) {
  const filtered = records.filter((r) => {
    const d = new Date(r.date + 'T12:00:00')
    return r.employeeId === employeeId && d.getMonth() === month && d.getFullYear() === year
  })
  const totalMinutes = filtered.reduce((s, r) => s + r.totalMinutes, 0)
  const daysWorked = filtered.filter((r) => r.totalMinutes > 0).length
  const absences = filtered.filter((r) => r.entries.length === 0).length
  return {
    records: filtered,
    totalMinutes,
    totalHours: formatMinutes(totalMinutes),
    daysWorked,
    absences,
    days: filtered.length,
  }
}
