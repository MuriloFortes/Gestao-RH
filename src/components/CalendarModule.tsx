import { useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
} from 'lucide-react'
import { useScopedData } from '@/context/DataContext'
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
  const today = todayISO()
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
      .sort((a, b) => a.type.localeCompare(b.type))
  }, [selectedDate, allEvents])

  const todayEventsCount = useMemo(
    () => allEvents.filter((e) => e.date === today && e.status !== 'pago' && e.status !== 'realizado' && e.status !== 'recebida').length,
    [allEvents, today],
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
    setSelectedDate(null!)
  }

  const nextMonth = () => {
    if (viewDate.month === 11) setViewDate({ year: viewDate.year + 1, month: 0 })
    else setViewDate({ year: viewDate.year, month: viewDate.month + 1 })
    setSelectedDate(null!)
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

      {todayEventsCount > 0 && (
        <div className="rounded-lg border border-warning/30 bg-warning/5 p-3">
          <p className="text-sm font-medium text-yellow-800">
            {todayEventsCount} evento(s) pendente(s) para hoje
          </p>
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
                      day.isToday && day.isCurrentMonth && 'bg-amber-50',
                      hasEvents && day.isCurrentMonth && !active && 'border border-border/80',
                      hasOverdue && 'border-destructive/30 bg-destructive/[0.03]',
                    )}
                  >
                    <span className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium',
                      day.isToday && day.isCurrentMonth && 'bg-amber-500 text-white',
                    )}>
                      {day.date.getDate()}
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
                                  .replace('text-pink-600', 'bg-pink-500')
                                  .replace('text-', 'bg-'),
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
              {selectedDayEvents.length} evento(s)
              {selectedDayEvents.length > 0 && (
                <span className="ml-2 text-[10px] text-muted-foreground">
                  · Total: {formatCurrency(selectedDayEvents.reduce((s, e) => {
                    const match = e.description.match(/R\$ ([\d,.]+)/)
                    return match ? s + parseFloat(match[1].replace('.', '').replace(',', '.')) : s
                  }, 0))}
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
                  {selectedDayEvents.map((event) => {
                    const cfg = getEventTypeConfig(event.type)
                    return (
                      <div key={event.id} className="flex gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
                        <div className={cn(
                          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                          cfg.color
                            .replace('text-red-600', 'bg-red-100 text-red-700')
                            .replace('text-green-600', 'bg-green-100 text-green-700')
                            .replace('text-blue-600', 'bg-blue-100 text-blue-700')
                            .replace('text-purple-600', 'bg-purple-100 text-purple-700')
                            .replace('text-orange-600', 'bg-orange-100 text-orange-700')
                            .replace('text-teal-600', 'bg-teal-100 text-teal-700')
                            .replace('text-pink-600', 'bg-pink-100 text-pink-700'),
                        )}>
                          {event.type === 'exame' ? 'E' :
                           event.type === 'entrega' ? 'D' :
                           event.type === 'cotacao' ? 'C' :
                           event.type === 'movimento_estoque' ? 'S' :
                           event.type === 'pagamento' ? 'P' :
                           event.type === 'recebimento' ? 'R' : '?'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-medium leading-tight">{event.title}</p>
                            {getStatusBadge(event.status)}
                          </div>
                          <p className="mt-0.5 text-xs text-muted-foreground">{event.description}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
                            <span className={cn('font-medium', cfg.color)}>{cfg.label}</span>
                            {showCompanyBadge && event.companyId && (
                              <CompanyBadge companyId={event.companyId} />
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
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
            {allEvents.filter((e) => e.date >= today).length} evento(s) de hoje em diante
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border max-h-[300px] overflow-y-auto">
            {allEvents
              .filter((e) => e.date >= today)
              .sort((a, b) => a.date.localeCompare(b.date))
              .slice(0, 50)
              .map((event) => {
                const cfg = getEventTypeConfig(event.type)
                return (
                  <div key={event.id} className="flex items-center gap-3 px-4 py-2 hover:bg-muted/30 transition-colors">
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
                        <span className="text-xs font-medium text-muted-foreground">{formatDate(event.date)}</span>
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
