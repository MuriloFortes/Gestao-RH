import { useMemo, useState } from 'react'
import {
  Gift,
  History,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react'
import type { Benefit, Employee } from '@/types'
import { useScopedData } from '@/context/DataContext'
import { exportRHExcel } from '@/services/exportService'
import { exportRHPDF } from '@/services/pdfService'
import { CompanyBadge } from '@/components/common/CompanySelector'
import {
  getBenefitStats,
  getBenefitsForEmployee,
  getEmployeeName,
  logBenefitChange,
} from '@/services/rhService'
import { formatDate, formatDateTime } from '@/utils/formatters'
import { todayISO } from '@/utils/dateUtils'
import { notifySuccess } from '@/services/notificationService'
import { toast } from 'sonner'
import { EmployeeFormDialog } from '@/components/rh/EmployeeFormDialog'
import { BenefitFormDialog } from '@/components/rh/BenefitFormDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { cn } from '@/lib/utils'

export function RHBenefitsModule() {
  const {
    data,
    scoped,
    setData,
    companyFilter,
    showCompanyBadge,
    resolveCompanyId,
  } = useScopedData()

  const [employeeSearch, setEmployeeSearch] = useState('')
  const [benefitSearch, setBenefitSearch] = useState('')
  const [benefitEmployeeFilter, setBenefitEmployeeFilter] = useState('all')
  const [benefitStatusFilter, setBenefitStatusFilter] = useState<'all' | 'ativo' | 'inativo'>('all')
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null)

  const [employeeFormOpen, setEmployeeFormOpen] = useState(false)
  const [benefitFormOpen, setBenefitFormOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)
  const [editingBenefit, setEditingBenefit] = useState<Benefit | null>(null)
  const [defaultEmployeeId, setDefaultEmployeeId] = useState<string>()
  const [deleteEmployeeTarget, setDeleteEmployeeTarget] = useState<string | null>(null)
  const [deleteBenefitTarget, setDeleteBenefitTarget] = useState<string | null>(null)
  const [deactivateBenefitTarget, setDeactivateBenefitTarget] = useState<Benefit | null>(null)

  const stats = useMemo(
    () => getBenefitStats(scoped.employees, scoped.benefits),
    [scoped.employees, scoped.benefits],
  )

  const filteredEmployees = useMemo(() => {
    return scoped.employees.filter((e) => {
      if (!employeeSearch) return true
      const q = employeeSearch.toLowerCase()
      return (
        e.name.toLowerCase().includes(q) ||
        e.role.toLowerCase().includes(q) ||
        e.email?.toLowerCase().includes(q)
      )
    })
  }, [scoped.employees, employeeSearch])

  const filteredBenefits = useMemo(() => {
    return scoped.benefits.filter((b) => {
      if (benefitEmployeeFilter !== 'all' && b.employeeId !== benefitEmployeeFilter) return false
      if (benefitStatusFilter !== 'all' && b.status !== benefitStatusFilter) return false
      if (benefitSearch) {
        const q = benefitSearch.toLowerCase()
        const empName = getEmployeeName(scoped.employees, b.employeeId).toLowerCase()
        if (
          !b.type.toLowerCase().includes(q) &&
          !b.valueOrDescription.toLowerCase().includes(q) &&
          !empName.includes(q)
        ) {
          return false
        }
      }
      return true
    })
  }, [scoped.benefits, scoped.employees, benefitEmployeeFilter, benefitStatusFilter, benefitSearch])

  const employeeBenefits = useMemo(() => {
    if (!selectedEmployeeId) return []
    return getBenefitsForEmployee(scoped.benefits, selectedEmployeeId)
  }, [scoped.benefits, selectedEmployeeId])

  const sortedHistory = useMemo(
    () => [...scoped.benefitHistory].sort((a, b) => b.timestamp.localeCompare(a.timestamp)),
    [scoped.benefitHistory],
  )

  const handleSaveEmployee = (employee: Employee) => {
    const saved = { ...employee, companyId: resolveCompanyId(employee.companyId) }
    const isEdit = data.employees.some((e) => e.id === saved.id)
    setData((prev) => ({
      ...prev,
      employees: isEdit
        ? prev.employees.map((e) => (e.id === saved.id ? saved : e))
        : [...prev.employees, saved],
    }))
    notifySuccess(isEdit ? 'Colaborador atualizado' : 'Colaborador adicionado')
  }

  const handleDeleteEmployee = (id: string) => {
    setDeleteEmployeeTarget(id)
  }

  const confirmDeleteEmployee = (id: string) => {
    const deleted = data.employees.find((e) => e.id === id)
    const deletedBenefits = data.benefits.filter((b) => b.employeeId === id)
    if (!deleted) return
    setData((prev) => ({
      ...prev,
      employees: prev.employees.filter((e) => e.id !== id),
      benefits: prev.benefits.filter((b) => b.employeeId !== id),
    }))
    if (selectedEmployeeId === id) setSelectedEmployeeId(null)
    toast('Colaborador excluído', {
      description: deleted.name,
      action: {
        label: 'Desfazer',
        onClick: () => {
          setData((prev) => ({
            ...prev,
            employees: [...prev.employees, deleted],
            benefits: [...prev.benefits, ...deletedBenefits],
          }))
        },
      },
    })
  }

  const handleSaveBenefit = (benefit: Benefit) => {
    const saved = { ...benefit, companyId: resolveCompanyId(benefit.companyId) }
    const isEdit = data.benefits.some((b) => b.id === saved.id)
    const previous = data.benefits.find((b) => b.id === saved.id)

    setData((prev) => {
      let history = prev.benefitHistory
      const empName = getEmployeeName(prev.employees, saved.employeeId)

      if (isEdit && previous) {
        history = logBenefitChange(
          history,
          saved.id,
          'Atualização',
          `${saved.type} — ${empName}: ${previous.valueOrDescription} → ${saved.valueOrDescription}`,
        )
      } else {
        history = logBenefitChange(
          history,
          saved.id,
          'Inclusão',
          `${saved.type} — ${empName}: ${saved.valueOrDescription}`,
        )
      }

      return {
        ...prev,
        benefits: isEdit
          ? prev.benefits.map((b) => (b.id === saved.id ? saved : b))
          : [...prev.benefits, saved],
        benefitHistory: history,
      }
    })
    notifySuccess(isEdit ? 'Benefício atualizado' : 'Benefício adicionado')
  }

  const handleDeactivateBenefit = (benefit: Benefit) => {
    setDeactivateBenefitTarget(benefit)
  }

  const confirmDeactivateBenefit = (benefit: Benefit) => {
    const today = todayISO()
    setData((prev) => {
      const updated = {
        ...benefit,
        status: 'inativo' as const,
        exclusionDate: today,
      }
      return {
        ...prev,
        benefits: prev.benefits.map((b) => (b.id === benefit.id ? updated : b)),
        benefitHistory: logBenefitChange(
          prev.benefitHistory,
          benefit.id,
          'Exclusão (soft delete)',
          `${benefit.type} — exclusão em ${today}`,
        ),
      }
    })
    notifySuccess('Benefício inativado')
  }

  const handleDeleteBenefit = (id: string) => {
    setDeleteBenefitTarget(id)
  }

  const confirmDeleteBenefit = (id: string) => {
    const deleted = data.benefits.find((b) => b.id === id)
    if (!deleted) return
    setData((prev) => ({
      ...prev,
      benefits: prev.benefits.filter((b) => b.id !== id),
    }))
    toast('Benefício excluído', {
      action: {
        label: 'Desfazer',
        onClick: () => {
          setData((prev) => ({
            ...prev,
            benefits: [...prev.benefits, deleted],
          }))
        },
      },
    })
  }

  const openNewBenefit = (employeeId?: string) => {
    setEditingBenefit(null)
    setDefaultEmployeeId(employeeId)
    setBenefitFormOpen(true)
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={deleteEmployeeTarget !== null}
        onOpenChange={() => setDeleteEmployeeTarget(null)}
        title="Excluir colaborador"
        description={
          deleteEmployeeTarget && data.benefits.filter((b) => b.employeeId === deleteEmployeeTarget).length > 0
            ? `Este colaborador possui ${data.benefits.filter((b) => b.employeeId === deleteEmployeeTarget).length} benefício(s). Excluir mesmo assim?`
            : 'Excluir este colaborador?'
        }
        confirmLabel="Excluir"
        onConfirm={() => { if (deleteEmployeeTarget) confirmDeleteEmployee(deleteEmployeeTarget) }}
      />

      <ConfirmDialog
        open={deactivateBenefitTarget !== null}
        onOpenChange={() => setDeactivateBenefitTarget(null)}
        title="Inativar benefício"
        description={deactivateBenefitTarget ? `Inativar benefício "${deactivateBenefitTarget.type}"?` : ''}
        confirmLabel="Inativar"
        variant="default"
        onConfirm={() => { if (deactivateBenefitTarget) confirmDeactivateBenefit(deactivateBenefitTarget) }}
      />

      <ConfirmDialog
        open={deleteBenefitTarget !== null}
        onOpenChange={() => setDeleteBenefitTarget(null)}
        title="Excluir benefício"
        description="Excluir permanentemente este benefício?"
        confirmLabel="Excluir"
        onConfirm={() => { if (deleteBenefitTarget) confirmDeleteBenefit(deleteBenefitTarget) }}
      />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">RH — Benefícios</h2>
          <p className="text-muted-foreground">Colaboradores, benefícios e histórico de alterações</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => exportRHExcel(data, companyFilter)}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button variant="outline" onClick={() => exportRHPDF(data, companyFilter)}>
            <Download className="mr-2 h-4 w-4" />
            Exportar PDF
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Colaboradores</CardDescription>
            <CardTitle className="text-2xl">{stats.totalEmployees}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-l-4 border-l-success">
          <CardHeader className="pb-2">
            <CardDescription>Ativos</CardDescription>
            <CardTitle className="text-2xl text-success">{stats.activeEmployees}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Benefícios ativos</CardDescription>
            <CardTitle className="text-2xl">{stats.activeBenefits}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Inativos</CardDescription>
            <CardTitle className="text-2xl text-muted-foreground">{stats.inactiveBenefits}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Tabs defaultValue="employees">
        <TabsList className="flex h-auto flex-wrap gap-1">
          <TabsTrigger value="employees">
            <Users className="mr-2 h-4 w-4" />
            Colaboradores
          </TabsTrigger>
          <TabsTrigger value="benefits">
            <Gift className="mr-2 h-4 w-4" />
            Benefícios
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="mr-2 h-4 w-4" />
            Histórico
          </TabsTrigger>
        </TabsList>

        {/* EMPLOYEES */}
        <TabsContent value="employees" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-sm flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar colaborador..."
                className="pl-9"
                value={employeeSearch}
                onChange={(e) => setEmployeeSearch(e.target.value)}
              />
            </div>
            <Button
              onClick={() => {
                setEditingEmployee(null)
                setEmployeeFormOpen(true)
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Novo colaborador
            </Button>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/50">
                        <th className="px-4 py-3 text-left font-medium">Nome</th>
                        {showCompanyBadge && (
                          <th className="px-4 py-3 text-left font-medium">Empresa</th>
                        )}
                        <th className="px-4 py-3 text-left font-medium">Cargo</th>
                        <th className="px-4 py-3 text-left font-medium">Admissão</th>
                        <th className="px-4 py-3 text-left font-medium">Status</th>
                        <th className="px-4 py-3 text-right font-medium">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEmployees.map((emp) => {
                        const count = getBenefitsForEmployee(scoped.benefits, emp.id).filter(
                          (b) => b.status === 'ativo',
                        ).length
                        return (
                          <tr
                            key={emp.id}
                            className={cn(
                              'cursor-pointer border-b border-border/50 hover:bg-muted/30',
                              selectedEmployeeId === emp.id && 'bg-accent/50',
                            )}
                            onClick={() => setSelectedEmployeeId(emp.id)}
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                {emp.photo ? (
                                  <img src={emp.photo} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                                ) : (
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs text-muted-foreground">
                                    {emp.name.charAt(0).toUpperCase()}
                                  </div>
                                )}
                                <div>
                                  <p className="font-medium">{emp.name}</p>
                                  {emp.email && (
                                    <p className="text-xs text-muted-foreground">{emp.email}</p>
                                  )}
                                </div>
                              </div>
                            </td>
                            {showCompanyBadge && (
                              <td className="px-4 py-3">
                                <CompanyBadge companyId={emp.companyId} />
                              </td>
                            )}
                            <td className="px-4 py-3">{emp.role}</td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {formatDate(emp.admissionDate)}
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant={emp.status === 'ativo' ? 'success' : 'secondary'}>
                                {emp.status === 'ativo' ? 'Ativo' : 'Inativo'}
                              </Badge>
                              {count > 0 && (
                                <Badge variant="outline" className="ml-1 text-[10px]">
                                  {count} benef.
                                </Badge>
                              )}
                            </td>
                            <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  title="Adicionar benefício"
                                  onClick={() => openNewBenefit(emp.id)}
                                >
                                  <Gift className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => {
                                    setEditingEmployee(emp)
                                    setEmployeeFormOpen(true)
                                  }}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive"
                                  onClick={() => handleDeleteEmployee(emp.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                      {filteredEmployees.length === 0 && (
                        <tr>
                          <td colSpan={showCompanyBadge ? 6 : 5} className="px-4 py-12 text-center text-muted-foreground">
                            Nenhum colaborador encontrado
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Benefícios do colaborador</CardTitle>
                <CardDescription>
                  {selectedEmployeeId
                    ? getEmployeeName(scoped.employees, selectedEmployeeId)
                    : 'Selecione um colaborador'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {selectedEmployeeId ? (
                  <ul className="space-y-2">
                    {employeeBenefits.length === 0 && (
                      <p className="text-sm text-muted-foreground">Nenhum benefício cadastrado</p>
                    )}
                    {employeeBenefits.map((b) => (
                      <li
                        key={b.id}
                        className="rounded-lg border border-border p-3 text-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-medium">{b.type}</p>
                            <p className="text-muted-foreground">{b.valueOrDescription}</p>
                          </div>
                          <Badge variant={b.status === 'ativo' ? 'success' : 'secondary'}>
                            {b.status}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Desde {formatDate(b.inclusionDate)}
                          {b.exclusionDate && ` · até ${formatDate(b.exclusionDate)}`}
                        </p>
                      </li>
                    ))}
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2 w-full"
                      onClick={() => openNewBenefit(selectedEmployeeId)}
                    >
                      <Plus className="mr-1 h-4 w-4" />
                      Adicionar benefício
                    </Button>
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Clique em um colaborador na tabela para ver seus benefícios.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* BENEFITS */}
        <TabsContent value="benefits" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-[180px] flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar benefício..."
                  className="pl-9"
                  value={benefitSearch}
                  onChange={(e) => setBenefitSearch(e.target.value)}
                />
              </div>
              <Select value={benefitEmployeeFilter} onValueChange={setBenefitEmployeeFilter}>
                <SelectTrigger className="w-44">
                  <SelectValue placeholder="Colaborador" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {scoped.employees.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={benefitStatusFilter}
                onValueChange={(v) => setBenefitStatusFilter(v as typeof benefitStatusFilter)}
              >
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Status</SelectItem>
                  <SelectItem value="ativo">Ativo</SelectItem>
                  <SelectItem value="inativo">Inativo</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={() => openNewBenefit()} disabled={scoped.employees.length === 0}>
              <Plus className="mr-2 h-4 w-4" />
              Novo benefício
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="px-4 py-3 text-left font-medium">Colaborador</th>
                      {showCompanyBadge && (
                        <th className="px-4 py-3 text-left font-medium">Empresa</th>
                      )}
                      <th className="px-4 py-3 text-left font-medium">Benefício</th>
                      <th className="px-4 py-3 text-left font-medium">Valor/Descrição</th>
                      <th className="px-4 py-3 text-left font-medium">Inclusão</th>
                      <th className="px-4 py-3 text-left font-medium">Exclusão</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBenefits.map((b) => (
                      <tr key={b.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">
                          {getEmployeeName(scoped.employees, b.employeeId)}
                        </td>
                        {showCompanyBadge && (
                          <td className="px-4 py-3">
                            <CompanyBadge companyId={b.companyId} />
                          </td>
                        )}
                        <td className="px-4 py-3">{b.type}</td>
                        <td className="max-w-[180px] truncate px-4 py-3">{b.valueOrDescription}</td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {formatDate(b.inclusionDate)}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {formatDate(b.exclusionDate)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={b.status === 'ativo' ? 'success' : 'secondary'}>
                            {b.status === 'ativo' ? 'Ativo' : 'Inativo'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            {b.status === 'ativo' && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-warning"
                                title="Inativar (soft delete)"
                                onClick={() => handleDeactivateBenefit(b)}
                              >
                                <UserMinus className="h-4 w-4" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                setEditingBenefit(b)
                                setBenefitFormOpen(true)
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive"
                              onClick={() => handleDeleteBenefit(b.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredBenefits.length === 0 && (
                      <tr>
                        <td colSpan={showCompanyBadge ? 8 : 7} className="px-4 py-12 text-center text-muted-foreground">
                          Nenhum benefício encontrado
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* HISTORY */}
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Histórico de ajustes</CardTitle>
              <CardDescription>Registro de inclusões, alterações e exclusões de benefícios</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="px-4 py-3 text-left font-medium">Data/Hora</th>
                      <th className="px-4 py-3 text-left font-medium">Ação</th>
                      <th className="px-4 py-3 text-left font-medium">Detalhes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedHistory.map((entry) => (
                      <tr key={entry.id} className="border-b border-border/50">
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                          {formatDateTime(entry.timestamp)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="secondary">{entry.action}</Badge>
                        </td>
                        <td className="px-4 py-3">{entry.details}</td>
                      </tr>
                    ))}
                    {sortedHistory.length === 0 && (
                      <tr>
                        <td colSpan={3} className="px-4 py-12 text-center text-muted-foreground">
                          Nenhum registro no histórico
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <EmployeeFormDialog
        open={employeeFormOpen}
        onOpenChange={setEmployeeFormOpen}
        employee={editingEmployee}
        showCompanyField={showCompanyBadge}
        onSave={handleSaveEmployee}
      />

      <BenefitFormDialog
        open={benefitFormOpen}
        onOpenChange={setBenefitFormOpen}
        benefit={editingBenefit}
        employees={scoped.employees}
        defaultEmployeeId={defaultEmployeeId}
        showCompanyField={showCompanyBadge}
        onSave={handleSaveBenefit}
      />
    </div>
  )
}
