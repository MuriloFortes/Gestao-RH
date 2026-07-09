import { useMemo, useRef, useState } from 'react'
import {
  Clock,
  Coffee,
  CornerDownLeft,
  DoorOpen,
  FileText,
  History,
  Trash2,
  Upload,
  User,
} from 'lucide-react'
import type { TimeRecordEntry, TimeRecordEntryType } from '@/types'
import { useScopedData, useData } from '@/context/DataContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  calculateTotalMinutes,
  formatMinutes,
  getEmployeeTimeSummary,
} from '@/services/timeTrackingService'
import { todayISO } from '@/utils/dateUtils'
import { formatDate } from '@/utils/formatters'
import { notifySuccess } from '@/services/notificationService'
import { cn } from '@/lib/utils'

const ENTRY_LABELS: Record<TimeRecordEntryType, string> = {
  entrada: 'Entrada',
  almoco_saida: 'Saída almoço',
  almoco_retorno: 'Retorno almoço',
  saida: 'Saída',
}

const ENTRY_ICONS: Record<TimeRecordEntryType, typeof Clock> = {
  entrada: DoorOpen,
  almoco_saida: Coffee,
  almoco_retorno: Coffee,
  saida: CornerDownLeft,
}

const NEXT_ENTRY: Record<TimeRecordEntryType | 'none', TimeRecordEntryType | null> = {
  none: 'entrada',
  entrada: 'almoco_saida',
  almoco_saida: 'almoco_retorno',
  almoco_retorno: 'saida',
  saida: null,
}

export function TimeTrackingModule() {
  const { data, setData, scoped, companyFilter } = useScopedData()
  const { resolveCompanyId } = useData()
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
  const [observation, setObservation] = useState('')
  const [attachment, setAttachment] = useState('')
  const [activeTab, setActiveTab] = useState<'hoje' | 'historico'>('hoje')
  const [searchMonth, setSearchMonth] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const fileInputRef = useRef<HTMLInputElement>(null)

  const today = todayISO()
  const now = new Date()
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

  const employees = useMemo(() => {
    if (companyFilter === 'all') return scoped.employees
    return scoped.employees.filter((e) => e.companyId === companyFilter)
  }, [scoped.employees, companyFilter])

  const selectedEmployee = employees.find((e) => e.id === selectedEmployeeId)

  const todayRecord = useMemo(() => {
    if (!selectedEmployeeId) return null
    return scoped.timeRecords.find(
      (r) => r.employeeId === selectedEmployeeId && r.date === today,
    ) ?? null
  }, [scoped.timeRecords, selectedEmployeeId, today])

  const lastEntryType: TimeRecordEntryType | 'none' = useMemo(() => {
    if (!todayRecord || todayRecord.entries.length === 0) return 'none'
    return todayRecord.entries[todayRecord.entries.length - 1].type
  }, [todayRecord])

  const nextType = NEXT_ENTRY[lastEntryType]

  const handleClock = () => {
    if (!nextType || !selectedEmployeeId) return
    const newEntry: TimeRecordEntry = { type: nextType, time: currentTime }
    let updated: TimeRecordEntry[]

    const companyId = selectedEmployee?.companyId ?? resolveCompanyId()

    if (todayRecord) {
      updated = [...todayRecord.entries, newEntry]
    } else {
      updated = [newEntry]
    }

    const totalMinutes = calculateTotalMinutes(updated)

    const record = {
      id: todayRecord?.id ?? crypto.randomUUID(),
      companyId: todayRecord?.companyId ?? companyId,
      employeeId: selectedEmployeeId,
      date: today,
      entries: updated,
      totalMinutes,
      observation: observation || todayRecord?.observation || undefined,
      attachment: attachment || todayRecord?.attachment || undefined,
      createdAt: todayRecord?.createdAt ?? new Date().toISOString(),
    }

    const rest = scoped.timeRecords.filter((r) => r.id !== record.id)
    setData({ ...data, timeRecords: [...rest, record] })
    notifySuccess(`${ENTRY_LABELS[nextType]} registrada: ${currentTime}`)
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setAttachment(reader.result as string)
    reader.readAsDataURL(file)
    notifySuccess('Comprovante anexado')
  }

  const saveObservation = () => {
    if (!todayRecord || !selectedEmployeeId) return
    const updated = { ...todayRecord, observation: observation || undefined }
    const rest = scoped.timeRecords.filter((r) => r.id !== updated.id)
    setData({ ...data, timeRecords: [...rest, updated] })
    notifySuccess('Observação salva')
  }

  const removeAttachment = () => {
    setAttachment('')
    if (todayRecord && todayRecord.attachment) {
      const updated = { ...todayRecord, attachment: undefined }
      const rest = scoped.timeRecords.filter((r) => r.id !== updated.id)
      setData({ ...data, timeRecords: [...rest, updated] })
    }
  }

  const handleDeleteRecord = (id: string) => {
    setData({ ...data, timeRecords: scoped.timeRecords.filter((r) => r.id !== id) })
    notifySuccess('Registro removido')
  }

  const monthRecords = useMemo(() => {
    if (!selectedEmployeeId) return []
    const [year, month] = searchMonth.split('-').map(Number)
    return scoped.timeRecords
      .filter((r) => {
        const d = new Date(r.date + 'T12:00:00')
        return r.employeeId === selectedEmployeeId && d.getMonth() === month - 1 && d.getFullYear() === year
      })
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [scoped.timeRecords, selectedEmployeeId, searchMonth])

  const summary = useMemo(() => {
    if (!selectedEmployeeId) return null
    const [year, month] = searchMonth.split('-').map(Number)
    return getEmployeeTimeSummary(scoped.timeRecords, selectedEmployeeId, month - 1, year)
  }, [scoped.timeRecords, selectedEmployeeId, searchMonth])

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Controle de Ponto</h2>
          <p className="text-muted-foreground">Registro de jornada diária dos colaboradores</p>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-4 w-4" />
            Colaborador
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={selectedEmployeeId} onValueChange={setSelectedEmployeeId}>
            <SelectTrigger className="w-full sm:w-72">
              <SelectValue placeholder="Selecione um colaborador" />
            </SelectTrigger>
            <SelectContent>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {selectedEmployee && (
        <>
          <div className="flex gap-2">
            <Button
              variant={activeTab === 'hoje' ? 'default' : 'outline'}
              onClick={() => setActiveTab('hoje')}
            >
              <Clock className="mr-1 h-4 w-4" />
              Hoje
            </Button>
            <Button
              variant={activeTab === 'historico' ? 'default' : 'outline'}
              onClick={() => setActiveTab('historico')}
            >
              <History className="mr-1 h-4 w-4" />
              Histórico
            </Button>
          </div>

          {activeTab === 'hoje' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Clock className="h-4 w-4" />
                    Registro do dia
                  </CardTitle>
                  <CardDescription>{formatDate(today)}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.entries(ENTRY_LABELS) as [TimeRecordEntryType, string][]).map(([type, label]) => {
                      const entry = todayRecord?.entries.find((e) => e.type === type)
                      const Icon = ENTRY_ICONS[type]
                      const isNext = type === nextType
                      return (
                        <div
                          key={type}
                          className={cn(
                            'flex items-center gap-3 rounded-lg border p-3 text-sm',
                            entry
                              ? 'border-primary/30 bg-primary/5'
                              : isNext
                                ? 'border-dashed border-muted-foreground/30'
                                : 'border-border opacity-50',
                          )}
                        >
                          <Icon className={cn('h-4 w-4', entry ? 'text-primary' : 'text-muted-foreground')} />
                          <div className="flex-1">
                            <p className="text-muted-foreground">{label}</p>
                            <p className={cn('font-medium', entry && 'text-primary')}>
                              {entry?.time ?? '--:--'}
                            </p>
                          </div>
                          {entry && (
                            <Badge variant="success" className="text-[10px]">OK</Badge>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {nextType && (
                    <Button className="w-full" size="lg" onClick={handleClock}>
                      <Clock className="mr-2 h-5 w-5" />
                      Registrar {ENTRY_LABELS[nextType]} ({currentTime})
                    </Button>
                  )}

                  {!nextType && todayRecord && (
                    <div className="rounded-lg bg-success/10 p-4 text-center">
                      <p className="text-lg font-semibold text-green-700">
                        Jornada completa · {formatMinutes(todayRecord.totalMinutes)}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <FileText className="h-4 w-4" />
                    Observação e comprovante
                  </CardTitle>
                  <CardDescription>Atestados, abonos e observações do dia</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Observação</Label>
                    <div className="flex gap-2">
                      <Input
                        value={observation}
                        onChange={(e) => setObservation(e.target.value)}
                        placeholder="Ex.: Colaborador chegou atrasado, falta abonada..."
                        className="flex-1"
                      />
                      <Button variant="outline" onClick={saveObservation} disabled={!todayRecord || !observation}>
                        Salvar
                      </Button>
                    </div>
                    {todayRecord?.observation && (
                      <p className="rounded-md bg-muted p-2 text-sm text-muted-foreground">
                        {todayRecord.observation}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label>Comprovante (atestado/abono)</Label>
                    <div className="flex gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        onChange={handleFileUpload}
                        className="hidden"
                        id="time-attachment"
                      />
                      <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                        <Upload className="mr-1 h-4 w-4" />
                        {attachment || todayRecord?.attachment ? 'Trocar arquivo' : 'Anexar'}
                      </Button>
                      {(attachment || todayRecord?.attachment) && (
                        <Button variant="ghost" className="text-destructive" onClick={removeAttachment}>
                          <Trash2 className="mr-1 h-4 w-4" />
                          Remover
                        </Button>
                      )}
                    </div>
                    {(attachment || todayRecord?.attachment) && (
                      <p className="text-xs text-muted-foreground">✓ Comprovante anexado</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === 'historico' && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <History className="h-4 w-4" />
                  Histórico mensal
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Input
                    type="month"
                    value={searchMonth}
                    onChange={(e) => setSearchMonth(e.target.value)}
                    className="w-44"
                  />
                  {summary && (
                    <div className="flex gap-3 text-sm text-muted-foreground">
                      <span>Dias: <strong>{summary.days}</strong></span>
                      <span>Total: <strong>{summary.totalHours}</strong></span>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {monthRecords.length === 0 ? (
                  <div className="px-6 py-12 text-center text-muted-foreground">
                    Nenhum registro neste mês
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border bg-muted/50">
                          <th className="px-4 py-3 text-left font-medium">Data</th>
                          <th className="px-4 py-3 text-left font-medium">Entrada</th>
                          <th className="px-4 py-3 text-left font-medium">Saída almoço</th>
                          <th className="px-4 py-3 text-left font-medium">Retorno almoço</th>
                          <th className="px-4 py-3 text-left font-medium">Saída</th>
                          <th className="px-4 py-3 text-left font-medium">Total</th>
                          <th className="px-4 py-3 text-left font-medium">Obs</th>
                          <th className="px-4 py-3 text-right font-medium">Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {monthRecords.map((r) => {
                          const entrada = r.entries.find((e) => e.type === 'entrada')
                          const almocoSaida = r.entries.find((e) => e.type === 'almoco_saida')
                          const almocoRetorno = r.entries.find((e) => e.type === 'almoco_retorno')
                          const saida = r.entries.find((e) => e.type === 'saida')
                          return (
                            <tr key={r.id} className="border-b border-border/50 hover:bg-muted/30">
                              <td className="px-4 py-3 font-medium">{formatDate(r.date)}</td>
                              <td className="px-4 py-3">{entrada?.time ?? '--'}</td>
                              <td className="px-4 py-3">{almocoSaida?.time ?? '--'}</td>
                              <td className="px-4 py-3">{almocoRetorno?.time ?? '--'}</td>
                              <td className="px-4 py-3">{saida?.time ?? '--'}</td>
                              <td className="px-4 py-3">
                                {r.totalMinutes > 0 ? (
                                  <Badge variant="success">{formatMinutes(r.totalMinutes)}</Badge>
                                ) : (
                                  <span className="text-muted-foreground">--</span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                {r.observation ? (
                                  <span className="cursor-help text-muted-foreground" title={r.observation}>
                                    <FileText className="h-3.5 w-3.5" />
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground">--</span>
                                )}
                                {r.attachment && (
                                  <span className="ml-1 text-xs text-muted-foreground">📎</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive"
                                  onClick={() => handleDeleteRecord(r.id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {!selectedEmployee && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Clock className="mx-auto mb-3 h-10 w-10 opacity-40" />
            <p>Selecione um colaborador para registrar o ponto</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
