import type { AppData, CalendarEvent, CalendarEventType } from '@/types'
import { startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameMonth, isToday } from 'date-fns'
import { getOverdueDays } from '@/utils/dateUtils'
import { getEmployeeName } from '@/services/rhService'

export interface DayEvents {
  date: Date
  dateStr: string
  events: CalendarEvent[]
  isCurrentMonth: boolean
  isToday: boolean
  counts: Record<CalendarEventType, number>
  totalCount: number
}

export function getCalendarEvents(data: AppData, companyFilter: string): CalendarEvent[] {
  const events: CalendarEvent[] = []
  const today = new Date().toISOString().split('T')[0]

  const filterCompany = (cid?: string) => companyFilter === 'all' || cid === companyFilter || !cid

  const purchaseMap = new Map(data.purchaseNeeds.map((p) => [p.id, p]))
  const inventoryMap = new Map(data.inventoryItems.map((i) => [i.id, i]))

  for (const t of data.transactions) {
    if (!filterCompany(t.companyId)) continue
    if (t.status === 'pendente') {
      const overdue = getOverdueDays(t.dueDate, t.status) > 0
      events.push({
        id: `trans-due-${t.id}`,
        date: t.dueDate,
        type: t.type === 'pagar' ? 'pagamento' : 'recebimento',
        title: `${t.type === 'pagar' ? 'Pagar' : 'Receber'}: ${t.description}`,
        description: `${t.supplierOrClient} · R$ ${t.value.toFixed(2)}`,
        status: overdue ? 'vencido' : 'pendente',
        entityId: t.id,
        companyId: t.companyId,
      })
    }
    if (t.paymentDate) {
      events.push({
        id: `trans-paid-${t.id}`,
        date: t.paymentDate,
        type: 'pagamento',
        title: `Pago: ${t.description}`,
        description: `${t.supplierOrClient} · R$ ${t.value.toFixed(2)}`,
        status: 'pago',
        entityId: t.id,
        companyId: t.companyId,
      })
    }
  }

  for (const e of data.exams) {
    if (!filterCompany(e.companyId)) continue
    const name = getEmployeeName(data.employees, e.employeeId)
    const examTypeLabel: Record<string, string> = {
      admissional: 'Admissional',
      demissional: 'Demissional',
      periodico: 'Periódico',
      retorno: 'Retorno',
      mudanca_funcao: 'Mudança de função',
    }
    events.push({
      id: `exam-${e.id}`,
      date: e.scheduledDate,
      type: 'exame',
      title: `Exame: ${name}`,
      description: `${examTypeLabel[e.examType] ?? e.examType} · ${e.clinic}`,
      status: e.status === 'realizado' ? 'realizado' : e.scheduledDate < today ? 'vencido' : e.status,
      entityId: e.id,
      companyId: e.companyId,
    })
    if (e.completedDate) {
      events.push({
        id: `exam-done-${e.id}`,
        date: e.completedDate,
        type: 'exame',
        title: `Exame realizado: ${name}`,
        description: `${examTypeLabel[e.examType] ?? e.examType} · ${e.clinic}`,
        status: 'realizado',
        entityId: e.id,
        companyId: e.companyId,
      })
    }
  }

  for (const q of data.quotes) {
    if (!filterCompany(q.companyId)) continue
    const product = purchaseMap.get(q.productId)
    const productName = product?.productName ?? 'Produto'
    if (q.expectedDeliveryDate) {
      events.push({
        id: `delivery-${q.id}`,
        date: q.expectedDeliveryDate,
        type: 'entrega',
        title: `Entrega: ${productName}`,
        description: `${q.supplier} · ${q.quotedQuantity} unidades`,
        status: q.deliveryStatus === 'recebida' ? 'recebida' : q.deliveryStatus === 'atrasada' ? 'vencido' : 'pendente',
        entityId: q.id,
        companyId: q.companyId,
      })
    }
    events.push({
      id: `quote-validity-${q.id}`,
      date: q.validityDate,
      type: 'cotacao',
      title: `Cotação vence: ${productName}`,
      description: `${q.supplier} · R$ ${q.unitPrice.toFixed(2)}/un`,
      status: q.validityDate < today ? 'vencido' : 'pendente',
      entityId: q.id,
      companyId: q.companyId,
    })
  }

  for (const sm of data.stockMovements) {
    if (!filterCompany(sm.companyId)) continue
    const item = inventoryMap.get(sm.itemId)
    events.push({
      id: `stock-${sm.id}`,
      date: sm.date,
      type: 'movimento_estoque',
      title: `Estoque: ${sm.type === 'entrada' ? 'Entrada' : sm.type === 'saida' ? 'Saída' : 'Ajuste'}`,
      description: `${item?.name ?? 'Item'} · ${sm.quantity} ${item?.unit ?? 'un'}`,
      status: sm.type,
      entityId: sm.id,
      companyId: sm.companyId,
    })
  }

  return events
}

export function buildMonthDays(year: number, month: number, events: CalendarEvent[]): DayEvents[] {
  const start = startOfMonth(new Date(year, month))
  const end = endOfMonth(start)
  const days = eachDayOfInterval({ start, end })
  const startPad = getDay(start)
  const endPad = 6 - getDay(end)
  const padded: Date[] = [
    ...Array.from({ length: startPad }, (_, i) => new Date(year, month, -startPad + i + 1)),
    ...days,
    ...Array.from({ length: endPad }, (_, i) => new Date(year, month + 1, i + 1)),
  ]

  return padded.map((date) => {
    const dateStr = date.toISOString().split('T')[0]
    const dayEvents = events.filter((e) => e.date === dateStr)
    const counts = { pagamento: 0, recebimento: 0, exame: 0, entrega: 0, cotacao: 0, movimento_estoque: 0, vencimento_beneficio: 0 } as Record<CalendarEventType, number>
    for (const e of dayEvents) {
      counts[e.type] = (counts[e.type] ?? 0) + 1
    }
    const totalCount = dayEvents.length
    return { date, dateStr, events: dayEvents, isCurrentMonth: isSameMonth(date, start), isToday: isToday(date), counts, totalCount }
  })
}

const EVENT_TYPE_CONFIG: Record<CalendarEventType, { label: string, color: string, bgColor: string }> = {
  pagamento: { label: 'Pagamento', color: 'text-red-600', bgColor: 'bg-red-100' },
  recebimento: { label: 'Recebimento', color: 'text-green-600', bgColor: 'bg-green-100' },
  exame: { label: 'Exame', color: 'text-blue-600', bgColor: 'bg-blue-100' },
  entrega: { label: 'Entrega', color: 'text-purple-600', bgColor: 'bg-purple-100' },
  cotacao: { label: 'Cotação', color: 'text-orange-600', bgColor: 'bg-orange-100' },
  movimento_estoque: { label: 'Estoque', color: 'text-teal-600', bgColor: 'bg-teal-100' },
  vencimento_beneficio: { label: 'Benefício', color: 'text-pink-600', bgColor: 'bg-pink-100' },
}

export function getEventTypeConfig(type: CalendarEventType) {
  return EVENT_TYPE_CONFIG[type]
}

const PLURAL_LABELS: Record<CalendarEventType, string> = {
  pagamento: 'Pagamentos',
  recebimento: 'Recebimentos',
  exame: 'Exames',
  entrega: 'Entregas',
  cotacao: 'Cotações',
  movimento_estoque: 'Mov. Estoque',
  vencimento_beneficio: 'Venc. Benefícios',
}

export function formatDaySummary(counts: Record<CalendarEventType, number>): string {
  const parts: string[] = []
  for (const [type, cfg] of Object.entries(EVENT_TYPE_CONFIG)) {
    const t = type as CalendarEventType
    const count = counts[t]
    if (count && count > 0) {
      const label = count === 1 ? cfg.label : PLURAL_LABELS[t]
      parts.push(`${count} ${label}`)
    }
  }
  return parts.join(', ') || 'Nenhum evento'
}

export function getAllEventTypes(): CalendarEventType[] {
  return Object.keys(EVENT_TYPE_CONFIG) as CalendarEventType[]
}
