import { useMemo, useState } from 'react'
import {
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react'
import type { Exam, ExamStatus, ExamType } from '@/types'
import { useScopedData } from '@/context/DataContext'
import { exportRHExcel } from '@/services/exportService'
import { CompanyBadge } from '@/components/common/CompanySelector'
import {
  EXAM_STATUS_LABELS,
  EXAM_TYPE_LABELS,
  getEmployeeName,
  getExamStats,
  getUpcomingExams,
} from '@/services/rhService'
import { formatDate } from '@/utils/formatters'
import { isDueToday, todayISO } from '@/utils/dateUtils'
import { notifySuccess } from '@/services/notificationService'
import { ExamFormDialog } from '@/components/rh/ExamFormDialog'
import { SimpleExcelImport } from '@/components/common/SimpleExcelImport'
import { generateId } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { BatchActionsBar } from '@/components/common/BatchActionsBar'
import { cn } from '@/lib/utils'

const statusVariant: Record<ExamStatus, 'secondary' | 'success' | 'warning' | 'destructive'> = {
  agendado: 'secondary',
  pendente: 'warning',
  realizado: 'success',
  cancelado: 'destructive',
}

export function RHExamsModule() {
  const {
    data,
    scoped,
    setData,
    companyFilter,
    showCompanyBadge,
    resolveCompanyId,
  } = useScopedData()

  const [search, setSearch] = useState('')
  const [employeeFilter, setEmployeeFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState<ExamType | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<ExamStatus | 'all'>('all')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Exam | null>(null)
  const [defaultEmployeeId, setDefaultEmployeeId] = useState<string>()
  const [importOpen, setImportOpen] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showOverdueBanner, setShowOverdueBanner] = useState(true)

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const stats = useMemo(() => getExamStats(scoped.exams), [scoped.exams])
  const upcoming = useMemo(() => getUpcomingExams(scoped.exams, 30), [scoped.exams])

  const filtered = useMemo(() => {
    return scoped.exams.filter((exam) => {
      if (employeeFilter !== 'all' && exam.employeeId !== employeeFilter) return false
      if (typeFilter !== 'all' && exam.examType !== typeFilter) return false
      if (statusFilter !== 'all' && exam.status !== statusFilter) return false
      if (search) {
        const q = search.toLowerCase()
        const name = getEmployeeName(scoped.employees, exam.employeeId).toLowerCase()
        if (
          !name.includes(q) &&
          !exam.clinic.toLowerCase().includes(q) &&
          !exam.notes?.toLowerCase().includes(q)
        ) {
          return false
        }
      }
      return true
    })
  }, [scoped.exams, scoped.employees, employeeFilter, typeFilter, statusFilter, search])

  const selectAllChecked = filtered.length > 0 && filtered.every((e) => selectedIds.has(e.id))
  const someSelected = filtered.some((e) => selectedIds.has(e.id))

  const toggleSelectAll = () => {
    if (selectAllChecked) setSelectedIds(new Set())
    else setSelectedIds(new Set(filtered.map((e) => e.id)))
  }

  const clearSelection = () => setSelectedIds(new Set())

  const handleSave = (exam: Exam) => {
    const saved = { ...exam, companyId: resolveCompanyId(exam.companyId) }
    const isEdit = data.exams.some((e) => e.id === saved.id)
    setData((prev) => ({
      ...prev,
      exams: isEdit
        ? prev.exams.map((e) => (e.id === saved.id ? saved : e))
        : [...prev.exams, saved],
    }))
    notifySuccess(isEdit ? 'Exame atualizado' : 'Exame agendado')
  }

  const handleImportExams = (rows: Record<string, string>[], mode: 'replace' | 'append') => {
    const exams: Exam[] = rows.map((r) => ({
      id: generateId(),
      companyId: resolveCompanyId(),
      employeeId: '',
      examType: (r.tipo || r.examType || 'periodico') as ExamType,
      scheduledDate: r.data || r.scheduledDate || todayISO(),
      status: (r.status || 'agendado') as ExamStatus,
      clinic: r.clinica || r.clinic || '',
      notes: r.observacoes || r.notes || undefined,
    }))
    setData((prev) => ({
      ...prev,
      exams: mode === 'replace' ? exams : [...prev.exams, ...exams],
    }))
    notifySuccess(`${exams.length} exame(s) importado(s)`)
  }

  const handleDelete = (id: string) => {
    if (!window.confirm('Excluir este exame?')) return
    setData((prev) => ({
      ...prev,
      exams: prev.exams.filter((e) => e.id !== id),
    }))
    notifySuccess('Exame excluído')
  }

  const handleMarkCompleted = (exam: Exam) => {
    setData((prev) => ({
      ...prev,
      exams: prev.exams.map((e) =>
        e.id === exam.id
          ? { ...e, status: 'realizado' as const, completedDate: todayISO() }
          : e,
      ),
    }))
    notifySuccess('Exame marcado como realizado', getEmployeeName(scoped.employees, exam.employeeId))
  }

  const handleBatchMarkCompleted = () => {
    selectedIds.forEach((id) => {
      const exam = data.exams.find((e) => e.id === id)
      if (exam && (exam.status === 'agendado' || exam.status === 'pendente')) {
        handleMarkCompleted(exam)
      }
    })
    clearSelection()
  }

  const handleBatchDelete = () => {
    const deleted = data.exams.filter((e) => selectedIds.has(e.id))
    if (deleted.length === 0) return
    setData((prev) => ({
      ...prev,
      exams: prev.exams.filter((e) => !selectedIds.has(e.id)),
    }))
    notifySuccess(`${deleted.length} exame(s) excluído(s)`)
    clearSelection()
  }

  const handleBatchExport = () => {
    exportRHExcel(
      { ...data, exams: data.exams.filter((e) => selectedIds.has(e.id)), employees: [], benefitHistory: [] },
      companyFilter,
    )
    clearSelection()
  }

  const isOverdue = (exam: Exam) => {
    const today = todayISO()
    return (
      (exam.status === 'agendado' || exam.status === 'pendente') &&
      exam.scheduledDate < today
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">RH — Exames Ocupacionais</h2>
          <p className="text-muted-foreground">Agendamento e acompanhamento de exames médicos</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => exportRHExcel(data, companyFilter)}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Importar
          </Button>
          <Button
            onClick={() => {
              setEditing(null)
              setDefaultEmployeeId(undefined)
              setFormOpen(true)
            }}
            disabled={scoped.employees.length === 0}
          >
            <Plus className="mr-2 h-4 w-4" />
            Agendar exame
          </Button>
        </div>
      </div>

      {showOverdueBanner && stats.overdue > 0 && (
        <div className="group relative rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <button
            onClick={() => setShowOverdueBanner(false)}
            className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/20 hover:text-destructive group-hover:opacity-100"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="font-medium text-destructive">
            {stats.overdue} exame(s) com data programada vencida e não realizados
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total</CardDescription>
            <CardTitle className="text-2xl">{stats.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card className={cn(stats.today > 0 && 'border-l-4 border-l-warning')}>
          <CardHeader className="pb-2">
            <CardDescription>Hoje</CardDescription>
            <CardTitle className="text-2xl">{stats.today}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Próximos 30 dias</CardDescription>
            <CardTitle className="text-2xl">{stats.upcoming30}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Pendentes</CardDescription>
            <CardTitle className="text-2xl">{stats.pending}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-l-4 border-l-success">
          <CardHeader className="pb-2">
            <CardDescription>Realizados</CardDescription>
            <CardTitle className="text-2xl text-success">{stats.completed}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Upcoming timeline */}
      {upcoming.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-5 w-5 text-primary" />
              Próximos exames (30 dias)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {upcoming.slice(0, 8).map((exam) => {
                const isToday = isDueToday(exam.scheduledDate)
                return (
                  <div
                    key={exam.id}
                    className={cn(
                      'min-w-[160px] shrink-0 rounded-lg border p-3',
                      isToday ? 'border-warning bg-warning/10' : 'border-border',
                    )}
                  >
                    <p className="text-xs text-muted-foreground">
                      {formatDate(exam.scheduledDate)}
                      {isToday && (
                        <Badge variant="warning" className="ml-1 text-[10px]">
                          Hoje
                        </Badge>
                      )}
                    </p>
                    <p className="mt-1 font-medium leading-tight">
                      {getEmployeeName(scoped.employees, exam.employeeId)}
                    </p>
                    <p className="text-xs text-muted-foreground">{EXAM_TYPE_LABELS[exam.examType]}</p>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar colaborador, clínica..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={employeeFilter} onValueChange={setEmployeeFilter}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Colaborador" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Colaboradores</SelectItem>
            {scoped.employees.map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as ExamType | 'all')}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tipos</SelectItem>
            {(Object.keys(EXAM_TYPE_LABELS) as ExamType[]).map((t) => (
              <SelectItem key={t} value={t}>
                {EXAM_TYPE_LABELS[t]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as ExamStatus | 'all')}
        >
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Status</SelectItem>
            {(Object.keys(EXAM_STATUS_LABELS) as ExamStatus[]).map((s) => (
              <SelectItem key={s} value={s}>
                {EXAM_STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Stethoscope className="h-5 w-5" />
            Exames de Medicina Ocupacional
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="w-10 px-2 py-3">
                    <Checkbox
                      checked={selectAllChecked ? true : someSelected ? 'indeterminate' : false}
                      onCheckedChange={toggleSelectAll}
                      aria-label="Selecionar todos"
                    />
                  </th>
                  <th className="px-4 py-3 text-left font-medium">Colaborador</th>
                  {showCompanyBadge && (
                    <th className="px-4 py-3 text-left font-medium">Empresa</th>
                  )}
                  <th className="px-4 py-3 text-left font-medium">Tipo</th>
                  <th className="px-4 py-3 text-left font-medium">Programado</th>
                  <th className="px-4 py-3 text-left font-medium">Realizado</th>
                  <th className="px-4 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-left font-medium">Clínica</th>
                  <th className="px-4 py-3 text-left font-medium">Anexo</th>
                  <th className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((exam) => {
                  const overdue = isOverdue(exam)
                  const today = isDueToday(exam.scheduledDate)
                  return (
                    <tr
                      key={exam.id}
                      className={cn(
                        'border-b border-border/50 hover:bg-muted/30',
                        overdue && 'bg-destructive/5',
                        today && exam.status !== 'realizado' && 'bg-warning/5',
                      )}
                    >
                      <td className="w-10 px-2 py-3">
                        <Checkbox
                          checked={selectedIds.has(exam.id)}
                          onCheckedChange={() => toggleSelect(exam.id)}
                          aria-label={`Selecionar exame`}
                        />
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {getEmployeeName(scoped.employees, exam.employeeId)}
                        {exam.notes && (
                          <p className="text-xs text-muted-foreground">{exam.notes}</p>
                        )}
                      </td>
                      {showCompanyBadge && (
                        <td className="px-4 py-3">
                          <CompanyBadge companyId={exam.companyId} />
                        </td>
                      )}
                      <td className="px-4 py-3">{EXAM_TYPE_LABELS[exam.examType]}</td>
                      <td className="px-4 py-3">
                        {formatDate(exam.scheduledDate)}
                        {today && exam.status !== 'realizado' && (
                          <Badge variant="warning" className="ml-1 text-[10px]">
                            Hoje
                          </Badge>
                        )}
                        {overdue && (
                          <Badge variant="destructive" className="ml-1 text-[10px]">
                            Atrasado
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatDate(exam.completedDate)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={statusVariant[exam.status]}>
                          {EXAM_STATUS_LABELS[exam.status]}
                        </Badge>
                      </td>
                      <td className="max-w-[140px] truncate px-4 py-3">{exam.clinic}</td>
                      <td className="max-w-[120px] truncate px-4 py-3 text-muted-foreground">
                        {exam.attachment ? (
                          exam.attachment.startsWith('http') ? (
                            <a
                              href={exam.attachment}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary hover:underline"
                            >
                              Ver documento
                            </a>
                          ) : (
                            exam.attachment
                          )
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {(exam.status === 'agendado' || exam.status === 'pendente') && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-success"
                              title="Marcar como realizado"
                              onClick={() => handleMarkCompleted(exam)}
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              setEditing(exam)
                              setFormOpen(true)
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => handleDelete(exam.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={showCompanyBadge ? 10 : 9} className="px-4 py-12 text-center text-muted-foreground">
                      Nenhum exame encontrado
                    </td>
                  </tr>
                )}
              </tbody>
              </table>
            </div>
            <BatchActionsBar
              selectedCount={selectedIds.size}
              onClear={clearSelection}
              actions={[
                {
                  label: 'Marcar como Realizado',
                  onClick: handleBatchMarkCompleted,
                  disabled: !filtered.some((e) => (e.status === 'agendado' || e.status === 'pendente') && selectedIds.has(e.id)),
                },
                {
                  label: 'Excluir',
                  variant: 'destructive',
                  onClick: handleBatchDelete,
                },
                {
                  label: 'Exportar Selecionados',
                  variant: 'outline',
                  onClick: handleBatchExport,
                },
              ]}
            />
          </CardContent>
        </Card>

      <ExamFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        exam={editing}
        employees={scoped.employees}
        defaultEmployeeId={defaultEmployeeId}
        showCompanyField={showCompanyBadge}
        onSave={handleSave}
      />

      <SimpleExcelImport
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Exames"
        columns={[
          { key: 'examType', label: 'Tipo', required: true },
          { key: 'scheduledDate', label: 'Data' },
          { key: 'status', label: 'Status' },
          { key: 'clinic', label: 'Clínica' },
          { key: 'notes', label: 'Observações' },
        ]}
        onImport={handleImportExams}
      />
    </div>
  )
}
