import type { Transaction } from '@/types'
import { addDays, eachDayOfInterval, format, parseISO, startOfMonth, endOfMonth } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { todayISO } from '@/utils/dateUtils'

export interface MonthlySummary {
  month: string
  monthLabel: string
  totalPagar: number
  totalReceber: number
  totalPago: number
  totalRecebido: number
  saldo: number
}

export interface CashFlowProjectionDay {
  date: string
  dateLabel: string
  entradas: number
  saidas: number
  saldoDia: number
  saldoAcumulado: number
}

export interface SupplierTotal {
  name: string
  totalPagar: number
  totalReceber: number
  count: number
}

export function getMonthlySummaries(transactions: Transaction[], months = 6): MonthlySummary[] {
  const now = new Date()
  const summaries: MonthlySummary[] = []

  for (let i = months - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const start = format(startOfMonth(date), 'yyyy-MM-dd')
    const end = format(endOfMonth(date), 'yyyy-MM-dd')

    const monthTx = transactions.filter((t) => t.dueDate >= start && t.dueDate <= end)

    const totalPagar = monthTx.filter((t) => t.type === 'pagar').reduce((s, t) => s + t.value, 0)
    const totalReceber = monthTx.filter((t) => t.type === 'receber').reduce((s, t) => s + t.value, 0)
    const totalPago = monthTx
      .filter((t) => t.type === 'pagar' && t.status === 'pago')
      .reduce((s, t) => s + t.value, 0)
    const totalRecebido = monthTx
      .filter((t) => t.type === 'receber' && t.status === 'pago')
      .reduce((s, t) => s + t.value, 0)

    summaries.push({
      month: format(date, 'yyyy-MM'),
      monthLabel: format(date, 'MMMM yyyy', { locale: ptBR }),
      totalPagar,
      totalReceber,
      totalPago,
      totalRecebido,
      saldo: totalReceber - totalPagar,
    })
  }

  return summaries
}

export function getCashFlowProjection(transactions: Transaction[], days = 30): CashFlowProjectionDay[] {
  const start = parseISO(todayISO())
  const end = addDays(start, days - 1)
  const dayList = eachDayOfInterval({ start, end })

  let accumulated = transactions
    .filter((t) => t.status === 'pago' && t.paymentDate && t.paymentDate < todayISO())
    .reduce((sum, t) => sum + (t.type === 'receber' ? t.value : -t.value), 0)

  return dayList.map((day) => {
    const dayStr = format(day, 'yyyy-MM-dd')
    const pending = transactions.filter((t) => t.status === 'pendente' && t.dueDate === dayStr)

    const entradas = pending.filter((t) => t.type === 'receber').reduce((s, t) => s + t.value, 0)
    const saidas = pending.filter((t) => t.type === 'pagar').reduce((s, t) => s + t.value, 0)
    const saldoDia = entradas - saidas
    accumulated += saldoDia

    return {
      date: dayStr,
      dateLabel: format(day, 'dd/MM', { locale: ptBR }),
      entradas,
      saidas,
      saldoDia,
      saldoAcumulado: accumulated,
    }
  })
}

export function getTotalsBySupplier(transactions: Transaction[]): SupplierTotal[] {
  const map = new Map<string, SupplierTotal>()

  transactions.forEach((t) => {
    const key = t.supplierOrClient.trim() || 'Não informado'
    const existing = map.get(key) ?? { name: key, totalPagar: 0, totalReceber: 0, count: 0 }
    if (t.type === 'pagar') existing.totalPagar += t.value
    else existing.totalReceber += t.value
    existing.count += 1
    map.set(key, existing)
  })

  return Array.from(map.values()).sort(
    (a, b) => b.totalPagar + b.totalReceber - (a.totalPagar + a.totalReceber),
  )
}

export function getUniqueSuppliers(transactions: Transaction[]): string[] {
  return [...new Set(transactions.map((t) => t.supplierOrClient.trim()).filter(Boolean))].sort()
}
