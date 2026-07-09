import type { Transaction } from '@/types'
import {
  addDays,
  eachDayOfInterval,
  format,
  parseISO,
  startOfMonth,
  endOfMonth,
  subMonths,
} from 'date-fns'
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

export interface DREEntry {
  categoria: string
  receitas: number
  despesas: number
  resultado: number
}

export interface ScenarioProjectionDay {
  dateLabel: string
  otimista: number
  realista: number
  pessimista: number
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

function categorizeTransaction(t: Transaction): string {
  const desc = t.description.toLowerCase()
  const supplier = t.supplierOrClient.toLowerCase()

  if (t.type === 'receber') {
    if (desc.includes('serviço') || desc.includes('consultoria') || desc.includes('projeto')) return 'Prestação de Serviços'
    if (desc.includes('venda') || desc.includes('produto') || desc.includes('mercadoria')) return 'Venda de Produtos'
    return 'Outras Receitas'
  }

  if (desc.includes('aluguel') || desc.includes('condomínio')) return 'Aluguel e Condomínio'
  if (desc.includes('salário') || desc.includes('folha') || desc.includes('provento') || desc.includes('13º') || desc.includes('fgts') || desc.includes('inss')) return 'Folha e Encargos'
  if (desc.includes('água') || desc.includes('luz') || desc.includes('energia') || desc.includes('telefone') || desc.includes('internet') || desc.includes('gás')) return 'Utilidades'
  if (desc.includes('material') || desc.includes('insumo') || desc.includes('estoque') || desc.includes('mercadoria')) return 'Insumos e Materiais'
  if (supplier.includes('escritório') || desc.includes('escritório') || desc.includes('papelaria')) return 'Material Escritório'
  if (desc.includes('seguro') || desc.includes('plano de saúde') || desc.includes('odontológico')) return 'Seguros e Planos'
  if (desc.includes('marketing') || desc.includes('propaganda') || desc.includes('anúncio') || desc.includes('publicidade')) return 'Marketing e Publicidade'
  if (desc.includes('frete') || desc.includes('transporte') || desc.includes('combustível') || desc.includes('logística')) return 'Transporte e Logística'
  if (desc.includes('imposto') || desc.includes('taxa') || desc.includes('tributo') || desc.includes('iss') || desc.includes('icms') || desc.includes('pis') || desc.includes('cofins')) return 'Impostos e Taxas'
  if (desc.includes('manutenção') || desc.includes('reparo') || desc.includes('conserto')) return 'Manutenção'
  return 'Outras Despesas'
}

export function getDRE(transactions: Transaction[]): DREEntry[] {
  const map = new Map<string, DREEntry>()
  transactions.forEach((t) => {
    const cat = categorizeTransaction(t)
    const existing = map.get(cat) ?? { categoria: cat, receitas: 0, despesas: 0, resultado: 0 }
    if (t.type === 'receber') existing.receitas += t.value
    else existing.despesas += t.value
    existing.resultado = existing.receitas - existing.despesas
    map.set(cat, existing)
  })
  const entries = Array.from(map.values())
  entries.sort((a, b) => (b.receitas + b.despesas) - (a.receitas + a.despesas))
  return entries
}

export function getDRESummary(transactions: Transaction[]): {
  totalReceitas: number
  totalDespesas: number
  resultadoLiquido: number
} {
  const receitas = transactions
    .filter((t) => t.type === 'receber' && t.status === 'pago')
    .reduce((s, t) => s + t.value, 0)
  const despesas = transactions
    .filter((t) => t.type === 'pagar' && t.status === 'pago')
    .reduce((s, t) => s + t.value, 0)
  return { totalReceitas: receitas, totalDespesas: despesas, resultadoLiquido: receitas - despesas }
}

export function getHistoricalAverages(transactions: Transaction[]): {
  dailyInflow: number
  dailyOutflow: number
  months: number
} {
  const threeMonthsAgo = format(subMonths(parseISO(todayISO()), 3), 'yyyy-MM-dd')
  const paid = transactions.filter(
    (t) => t.status === 'pago' && t.paymentDate && t.paymentDate >= threeMonthsAgo,
  )
  if (paid.length === 0) return { dailyInflow: 0, dailyOutflow: 0, months: 0 }

  const firstDate = paid.reduce((min, t) => (t.paymentDate! < min ? t.paymentDate! : min), paid[0].paymentDate!)
  const lastDate = paid.reduce((max, t) => (t.paymentDate! > max ? t.paymentDate! : max), paid[0].paymentDate!)
  const daysDiff = Math.max(1, Math.round(
    (parseISO(lastDate).getTime() - parseISO(firstDate).getTime()) / (1000 * 60 * 60 * 24),
  ))

  const totalInflow = paid.filter((t) => t.type === 'receber').reduce((s, t) => s + t.value, 0)
  const totalOutflow = paid.filter((t) => t.type === 'pagar').reduce((s, t) => s + t.value, 0)

  return {
    dailyInflow: Math.round((totalInflow / daysDiff) * 100) / 100,
    dailyOutflow: Math.round((totalOutflow / daysDiff) * 100) / 100,
    months: Math.round(daysDiff / 30),
  }
}

export function getScenarioProjection(
  transactions: Transaction[],
  days = 30,
): {
  scenarios: ScenarioProjectionDay[]
  averages: ReturnType<typeof getHistoricalAverages>
} {
  const averages = getHistoricalAverages(transactions)
  const base = getCashFlowProjection(transactions, days)
  const hoje = parseISO(todayISO())

  const scenarios = base.map((day, i) => {
    const dayDate = addDays(hoje, i)
    const isWeekend = dayDate.getDay() === 0 || dayDate.getDay() === 6
    const dailyAvg = isWeekend ? 0 : 1

    const extraInflow = averages.dailyInflow * dailyAvg
    const extraOutflow = averages.dailyOutflow * dailyAvg

    return {
      dateLabel: day.dateLabel,
      otimista: day.saldoAcumulado + (extraInflow * 1.2 - extraOutflow * 0.8),
      realista: day.saldoAcumulado + (extraInflow - extraOutflow),
      pessimista: day.saldoAcumulado + (extraInflow * 0.8 - extraOutflow * 1.2),
    }
  })

  return { scenarios, averages }
}
