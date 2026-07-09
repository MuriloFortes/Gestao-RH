import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  DollarSign,
  ListChecks,
} from 'lucide-react'
import { useScopedData } from '@/context/DataContext'
import { useNavigate } from '@/context/NavigationContext'
import type { CalendarEventType, NavItem } from '@/types'
import {
  getCalendarEvents,
  buildMonthDays,
  getEventTypeConfig,
  getAllEventTypes,
  formatDaySummary,
} from '@/services/calendarService'
import { formatDate, formatCurrency } from '@/utils/formatters'
import { isDueToday, todayISO } from '@/utils/dateUtils'
import { CompanyBadge } from '@/components/common/CompanySelector'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const EVENT_ORDER: Record<string, number> = {
  pagamento: 0,
  recebimento: 1,
  exame: 2,
  entrega: 3,
  cotacao: 4,
  movimento_estoque: 5,
  vencimento_beneficio: 6,
}

function getStatusBadge(status: string) {
  if (status === 'pago' || status === 'realizado' || status === 'recebida')
    return <Badge variant="success" className="text-[10px]">OK</Badge>
  if (status === 'vencido' || status === 'atrasada')
    return <Badge variant="destructive" className="text-[10px]">Vencido</Badge>
  if (status === 'pendente' || status === 'agendado')
    return <Badge variant="warning" className="text-[10px]">Pendente</Badge>
  return <Badge variant="secondary" className="text-[10px]">{status}</Badge>
}

export function CalendarModule() {
  const { data, companyFilter, showCompanyBadge } = useScopedData()
  const navigate = useNavigate()
  const today = todayISO()

  const eventNavMap: Record<string, NavItem> = {
    pagamento: 'finance',
    recebimento: 'finance',
    exame: 'rh-exams',
    entrega: 'purchases',
    cotacao: 'purchases',
    movimento_estoque: 'inventory',
    vencimento_beneficio: 'rh-benefits',
  }

  const handleEventClick = (type: string) => {
    const target = eventNavMap[type]
    if (target) navigate(target)
  }
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const [selectedDate, setSelectedDate] = useState<string>(today)
  const [selectedTypes, setSelectedTypes] = useState<Set<string>>(new Set())

  const allEvents = useMemo(() => getCalendarEvents(data, companyFilter), [data, companyFilter])
  const filteredEvents = useMemo(() => {
    if (selectedTypes.size === 0) return allEvents
    return allEvents.filter((e) => selectedTypes.has(e.type))
  }, [allEvents, selectedTypes])

  const monthDays = useMemo(() => buildMonthDays(viewDate.year, viewDate.month, filteredEvents), [viewDate, filteredEvents])

  const selectedDayEvents = useMemo(() => {
    return allEvents
      .filter((e) => e.date === selectedDate)
      .sort((a, b) => (EVENT_ORDER[a.type] ?? 99) - (EVENT_ORDER[b.type] ?? 99))
  }, [selectedDate, allEvents])

  const todayEvents = useMemo(
    () => allEvents.filter((e) => e.date === today),
    [allEvents, today],
  )

  const todayPending = useMemo(
    () => todayEvents.filter((e) => e.status !== 'pago' && e.status !== 'realizado' && e.status !== 'recebida'),
    [todayEvents],
  )

  const todayFinancials = useMemo(() => {
    const txToday = data.transactions.filter((t) =>
      (companyFilter === 'all' || t.companyId === companyFilter) &&
      t.dueDate === today,
    )
    return {
      pagar: txToday.filter((t) => t.type === 'pagar' && t.status === 'pendente').reduce((s, t) => s + t.value, 0),
      receber: txToday.filter((t) => t.type === 'receber' && t.status === 'pendente').reduce((s, t) => s + t.value, 0),
    }
  }, [data.transactions, companyFilter, today])

  const overdueCount = useMemo(
    () => allEvents.filter((e) => e.status === 'vencido' || e.status === 'atrasada').length,
    [allEvents],
  )

  const upcomingCount = useMemo(
    () => allEvents.filter((e) => e.date >= today && e.status !== 'pago' && e.status !== 'realizado' && e.status !== 'recebida').length,
    [allEvents, today],
  )

  const eventTypeSummary = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const e of allEvents) {
      counts[e.type] = (counts[e.type] ?? 0) + 1
    }
    return counts
  }, [allEvents])

  const prevMonth = () => {
    if (viewDate.month === 0) setViewDate({ year: viewDate.year - 1, month: 11 })
    else setViewDate({ year: viewDate.year, month: viewDate.month - 1 })
    setSelectedDate('')
  }

  const nextMonth = () => {
    if (viewDate.month === 11) setViewDate({ year: viewDate.year + 1, month: 0 })
    else setViewDate({ year: viewDate.year, month: viewDate.month + 1 })
    setSelectedDate('')
  }

  const toggleType = (type: string) => {
    setSelectedTypes((prev) => {
      const next = new Set(prev)
      if (next.has(type)) next.delete(type)
      else next.add(type)
      return next
    })
  }

  const goToday = () => {
    const now = new Date()
    setViewDate({ year: now.getFullYear(), month: now.getMonth() })
    setSelectedDate(today)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Calendário</h2>
          <p className="text-muted-foreground">
            {allEvents.length} eventos totais · {upcomingCount} pendentes pela frente
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={goToday} className="rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted transition-colors">
            Hoje
          </button>
          <div className="flex items-center rounded-md border border-border">
            <button onClick={prevMonth} className="rounded-l-md p-2 hover:bg-muted transition-colors" aria-label="Mês anterior">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[140px] text-center text-sm font-medium">
              {MONTHS[viewDate.month]} {viewDate.year}
            </span>
            <button onClick={nextMonth} className="rounded-r-md p-2 hover:bg-muted transition-colors" aria-label="Próximo mês">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Card className={cn(todayPending.length > 0 && 'border-l-4 border-l-warning', 'cursor-pointer')} onClick={() => navigate('dashboard')}>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <Clock className="h-3 w-3" /> Hoje
            </CardDescription>
            <CardTitle className="text-2xl">{todayPending.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card className={cn(overdueCount > 0 && 'border-l-4 border-l-destructive', 'cursor-pointer')} onClick={() => navigate('finance')}>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" /> Vencidos
            </CardDescription>
            <CardTitle className={cn('text-2xl', overdueCount > 0 && 'text-destructive')}>{overdueCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="cursor-pointer" onClick={() => navigate('finance')}>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <DollarSign className="h-3 w-3" /> A pagar hoje
            </CardDescription>
            <CardTitle className="text-2xl text-destructive">{formatCurrency(todayFinancials.pagar)}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="cursor-pointer" onClick={() => navigate('finance')}>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1">
              <DollarSign className="h-3 w-3" /> A receber hoje
            </CardDescription>
            <CardTitle className="text-2xl text-success">{formatCurrency(todayFinancials.receber)}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Today's detailed banner */}
      {todayPending.length > 0 && (
        <div className="rounded-lg border border-warning/30 bg-warning/5 p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm font-medium">
                {todayPending.length} pendente(s) para hoje
              </p>
              <div className="mt-2 space-y-1">
                {todayPending.slice(0, 5).map((ev) => {
                  const cfg = getEventTypeConfig(ev.type)
                  return (
                    <div key={ev.id} className="flex items-center gap-2 text-xs">
                      <span className={cn('h-2 w-2 rounded-full shrink-0', cfg.color.replace('text-', 'bg-'))} />
                      <span className="truncate">{ev.title}</span>
                      <span className="text-muted-foreground truncate">{ev.description}</span>
                    </div>
                  )
                })}
                {todayPending.length > 5 && (
                  <p className="text-xs text-muted-foreground">
                    +{todayPending.length - 5} outro(s)
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground mr-1">Filtrar:</span>
        {getAllEventTypes().map((type) => {
          const cfg = getEventTypeConfig(type)
          const active = selectedTypes.size === 0 || selectedTypes.has(type)
          const count = eventTypeSummary[type] ?? 0
          return (
            <button
              key={type}
              onClick={() => toggleType(type)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors',
                active
                  ? 'border-foreground/20 bg-muted text-foreground'
                  : 'border-border text-muted-foreground opacity-50',
              )}
            >
              <span className={cn('h-2 w-2 rounded-full', cfg.color.replace('text-', 'bg-'))} />
              {cfg.label}
              {count > 0 && <span className="ml-0.5 text-[10px] text-muted-foreground">({count})</span>}
            </button>
          )
        })}
        {selectedTypes.size > 0 && (
          <button onClick={() => setSelectedTypes(new Set())} className="text-xs text-muted-foreground hover:text-foreground underline ml-2">
            Limpar
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardContent className="p-2">
            <div className="grid grid-cols-7 gap-[2px]">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="py-2 text-center text-xs font-medium text-muted-foreground">
                  {wd}
                </div>
              ))}
              {monthDays.map((day) => {
                const active = selectedDate === day.dateStr
                const hasEvents = day.isCurrentMonth && day.totalCount > 0
                const hasOverdue = day.events.some((e) => e.status === 'vencido' || e.status === 'atrasada')
                const overdueList = day.events.filter((e) => e.status === 'vencido' || e.status === 'atrasada')
                return (
                  <button
                    key={day.dateStr}
                    onClick={() => setSelectedDate(day.dateStr)}
                    disabled={!day.isCurrentMonth}
                    title={day.isCurrentMonth && day.totalCount > 0 ? formatDaySummary(day.counts) : undefined}
                    className={cn(
                      'relative flex min-h-[80px] flex-col items-center gap-0.5 rounded-lg p-1.5 text-xs transition-all',
                      !day.isCurrentMonth && 'text-muted-foreground/20',
                      day.isCurrentMonth && 'hover:bg-muted',
                      active && 'ring-2 ring-primary ring-offset-1',
                      day.isToday && day.isCurrentMonth && 'ring-2 ring-amber-400 ring-offset-1 bg-amber-50',
                      hasEvents && day.isCurrentMonth && !active && 'border border-border/80',
                      hasOverdue && 'border-destructive/30 bg-destructive/[0.03]',
                    )}
                    style={day.isToday ? { backgroundColor: 'var(--color-accent)' } : undefined}
                  >
                    <span className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium relative',
                      day.isToday && day.isCurrentMonth && 'bg-amber-500 text-white font-bold',
                    )}>
                      {day.date.getDate()}
                      {overdueList.length > 0 && (
                        <span className="absolute -right-1 -top-1 flex h-3 w-3 items-center justify-center rounded-full bg-destructive text-[7px] font-bold text-white">
                          !
                        </span>
                      )}
                    </span>
                    {hasEvents && (
                      <div className="flex flex-wrap justify-center gap-[2px] px-0.5">
                        {getAllEventTypes().map((type) => {
                          const count = day.counts[type]
                          if (!count) return null
                          const cfg = getEventTypeConfig(type)
                          return (
                            <span
                              key={type}
                              className={cn(
                                'inline-flex items-center justify-center h-4 min-w-[14px] rounded-sm px-[3px] text-[9px] font-bold text-white leading-none',
                                cfg.color
                                  .replace('text-red-600', 'bg-red-500')
                                  .replace('text-green-600', 'bg-green-500')
                                  .replace('text-blue-600', 'bg-blue-500')
                                  .replace('text-purple-600', 'bg-purple-500')
                                  .replace('text-orange-600', 'bg-orange-500')
                                  .replace('text-teal-600', 'bg-teal-500')
                                  .replace('text-pink-600', 'bg-pink-500'),
                              )}
                              title={`${count} ${cfg.label}`}
                            >
                              {count}
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarIcon className="h-4 w-4" />
              {selectedDate ? (
                <>
                  {formatDate(selectedDate)}
                  {isDueToday(selectedDate) && (
                    <Badge variant="warning" className="ml-1">Hoje</Badge>
                  )}
                </>
              ) : 'Selecione um dia'}
            </CardTitle>
            <CardDescription>
              <ListChecks className="mr-1 inline h-3 w-3" />
              {selectedDayEvents.length} evento(s)
              {selectedDayEvents.length > 0 && (
                <span className="ml-2 text-[10px] text-muted-foreground">
                  · {selectedDayEvents.filter((e) => e.status === 'vencido' || e.status === 'atrasada').length} vencido(s)
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[450px]">
              {selectedDayEvents.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-8 text-center text-sm text-muted-foreground">
                  <CalendarIcon className="mb-2 h-8 w-8 opacity-30" />
                  {selectedDate ? 'Nenhum evento neste dia' : 'Clique em um dia para ver os eventos'}
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {(() => {
                    const grouped: Record<string, typeof selectedDayEvents> = {}
                    for (const ev of selectedDayEvents) {
                      (grouped[ev.type] ??= []).push(ev)
                    }
                    return Object.entries(grouped).map(([type, events]) => {
                      const cfg = getEventTypeConfig(type as CalendarEventType)
                      return (
                        <div key={type}>
                          <div className={cn(
                            'sticky top-0 z-10 flex items-center gap-2 px-4 py-2 text-xs font-semibold',
                            cfg.color,
                            'bg-card',
                          )}>
                            <span className={cn('h-2 w-2 rounded-full', cfg.color.replace('text-', 'bg-'))} />
                            {cfg.label}
                            <span className="text-muted-foreground font-normal">({events.length})</span>
                          </div>
                          {events.map((event) => (
                            <div key={event.id} className="flex cursor-pointer gap-3 px-4 py-3 hover:bg-muted/30 transition-colors" onClick={() => handleEventClick(event.type)}>
                              <div className={cn(
                                'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                                cfg.color
                                  .replace('text-red-600', 'bg-red-100 text-red-700')
                                  .replace('text-green-600', 'bg-green-100 text-green-700')
                                  .replace('text-blue-600', 'bg-blue-100 text-blue-700')
                                  .replace('text-purple-600', 'bg-purple-100 text-purple-700')
                                  .replace('text-orange-600', 'bg-orange-100 text-orange-700')
                                  .replace('text-teal-600', 'bg-teal-100 text-teal-700')
                                  .replace('text-pink-600', 'bg-pink-100 text-pink-700'),
                              )}>
                                {type === 'exame' ? 'E' :
                                 type === 'entrega' ? 'D' :
                                 type === 'cotacao' ? 'C' :
                                 type === 'movimento_estoque' ? 'S' :
                                 type === 'pagamento' ? 'P' :
                                 type === 'recebimento' ? 'R' : '?'}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-sm font-medium leading-tight">{event.title}</p>
                                  {getStatusBadge(event.status)}
                                </div>
                                <p className="mt-0.5 text-xs text-muted-foreground">{event.description}</p>
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                                  {showCompanyBadge && event.companyId && (
                                    <CompanyBadge companyId={event.companyId} />
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )
                    })
                  })()}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {/* Próximos eventos */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-4 w-4" />
            Próximos eventos
          </CardTitle>
          <CardDescription>
            {upcomingCount} pendente(s) pela frente
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="max-h-[350px] overflow-y-auto">
            {(() => {
              const tomorrow = new Date()
              tomorrow.setDate(tomorrow.getDate() + 1)
              const tomorrowStr = tomorrow.toISOString().split('T')[0]
              const in7Days = new Date()
              in7Days.setDate(in7Days.getDate() + 7)
              const in7DaysStr = in7Days.toISOString().split('T')[0]

              const future = allEvents
                .filter((e) => e.date >= today)
                .sort((a, b) => a.date.localeCompare(b.date) || (EVENT_ORDER[a.type] ?? 99) - (EVENT_ORDER[b.type] ?? 99))
                .slice(0, 60)

              const groups: { label: string; events: typeof future }[] = [
                { label: 'Hoje', events: future.filter((e) => e.date === today) },
                { label: 'Amanhã', events: future.filter((e) => e.date === tomorrowStr) },
                { label: 'Esta semana', events: future.filter((e) => e.date > tomorrowStr && e.date <= in7DaysStr) },
                { label: 'Futuro', events: future.filter((e) => e.date > in7DaysStr) },
              ]

              return groups.map((group) =>
                group.events.length === 0 ? null : (
                  <div key={group.label}>
                    <div className="sticky top-0 z-10 bg-card px-4 py-2 text-xs font-semibold text-muted-foreground border-b border-border">
                      {group.label} · {group.events.length} evento(s)
                    </div>
                    <div className="divide-y divide-border">
                      {group.events.map((event) => {
                        const cfg = getEventTypeConfig(event.type)
                        return (
                          <div key={event.id} className="flex cursor-pointer items-center gap-3 px-4 py-2 hover:bg-muted/30 transition-colors" onClick={() => handleEventClick(event.type)}>
                            <div className={cn(
                              'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white',
                              cfg.color
                                .replace('text-red-600', 'bg-red-500')
                                .replace('text-green-600', 'bg-green-500')
                                .replace('text-blue-600', 'bg-blue-500')
                                .replace('text-purple-600', 'bg-purple-500')
                                .replace('text-orange-600', 'bg-orange-500')
                                .replace('text-teal-600', 'bg-teal-500')
                                .replace('text-pink-600', 'bg-pink-500'),
                            )}>
                              {new Date(event.date).getDate()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                {group.label === 'Hoje' && (
                                  <Badge variant="warning" className="text-[10px] px-1 py-0">Hoje</Badge>
                                )}
                                {group.label !== 'Hoje' && (
                                  <span className="text-xs font-medium text-muted-foreground">{formatDate(event.date)}</span>
                                )}
                                <span className="text-xs text-muted-foreground">·</span>
                                <span className={cn('text-xs font-medium', cfg.color)}>{cfg.label}</span>
                              </div>
                              <p className="text-sm font-medium leading-tight">{event.title}</p>
                              <p className="text-xs text-muted-foreground">{event.description}</p>
                            </div>
                            <div className="shrink-0">
                              {getStatusBadge(event.status)}
                            </div>
                            {showCompanyBadge && event.companyId && (
                              <CompanyBadge companyId={event.companyId} />
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ),
              )
            })()}
            {allEvents.filter((e) => e.date >= today).length === 0 && (
              <div className="p-6 text-center text-sm text-muted-foreground">
                Nenhum evento futuro encontrado
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
