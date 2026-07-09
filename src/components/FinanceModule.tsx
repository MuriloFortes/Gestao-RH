import React, { useMemo, useState, useCallback } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Paperclip,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import type { Transaction, TransactionStatus, TransactionType } from '@/types'
import { useScopedData } from '@/context/DataContext'
import { exportTransactionsExcel } from '@/services/exportService'
import { exportTransactionsPDF } from '@/services/pdfService'
import { getUniqueSuppliers } from '@/services/financeService'
import { CompanyBadge } from '@/components/common/CompanySelector'
import { getOverdueDays, isOverdue, todayISO } from '@/utils/dateUtils'
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters'
import { notifySuccess } from '@/services/notificationService'
import { toast } from 'sonner'
import { TransactionFormDialog } from '@/components/finance/TransactionFormDialog'
import { ExcelImportDialog } from '@/components/finance/ExcelImportDialog'
import { FinanceReports } from '@/components/finance/FinanceReports'
import { RecurringRuleDialog } from '@/components/finance/RecurringRuleDialog'
import { generateRecurringTransactions } from '@/services/recurringService'
import { getBudgetStatus, getTotalBudgetProgress, upsertBudget, deleteBudget } from '@/services/budgetService'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Pagination } from '@/components/ui/pagination'
import { BatchActionsBar } from '@/components/common/BatchActionsBar'
import { cn } from '@/lib/utils'
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, subMonths } from 'date-fns'

type SortField =
  | 'description'
  | 'type'
  | 'value'
  | 'dueDate'
  | 'paymentDate'
  | 'status'
  | 'supplierOrClient'

type SortDir = 'asc' | 'desc'

interface Filters {
  search: string
  type: TransactionType | 'all'
  status: TransactionStatus | 'all'
  supplier: string
  dateFrom: string
  dateTo: string
}

const defaultFilters: Filters = {
  search: '',
  type: 'all',
  status: 'all',
  supplier: 'all',
  dateFrom: '',
  dateTo: '',
}

const PAGE_SIZE = 25

interface BudgetDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  companyId: string
  onSave: (data: { companyId: string; category: string; month: number; year: number; limit: number }) => void
}

function BudgetDialog({ open, onOpenChange, companyId, onSave }: BudgetDialogProps) {
  const [category, setCategory] = useState('')
  const [limit, setLimit] = useState('')
  const now = new Date()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const val = parseFloat(limit.replace(',', '.'))
    if (!category.trim() || Number.isNaN(val) || val <= 0) return
    onSave({
      companyId,
      category: category.trim(),
      month: now.getMonth() + 1,
      year: now.getFullYear(),
      limit: val,
    })
    setCategory('')
    setLimit('')
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Novo Orçamento</DialogTitle>
          <DialogDescription>Defina um limite de gastos para uma categoria</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="budget-category">Categoria</Label>
            <Input
              id="budget-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Ex: insumo, escritório..."
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="budget-limit">Limite (R$)</Label>
            <Input
              id="budget-limit"
              type="number"
              step="0.01"
              min="0"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit">Salvar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function FinanceModule() {
  const {
    data,
    scoped,
    setData,
    companyFilter,
    showCompanyBadge,
    resolveCompanyId,
  } = useScopedData()
  const [filters, setFilters] = useState<Filters>(defaultFilters)
  const [sortField, setSortField] = useState<SortField>('dueDate')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [recurringOpen, setRecurringOpen] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [page, setPage] = useState(1)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [markPaidTarget, setMarkPaidTarget] = useState<Transaction | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())
  const [budgetDialogOpen, setBudgetDialogOpen] = useState(false)

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const suppliers = useMemo(() => getUniqueSuppliers(scoped.transactions), [scoped.transactions])
  const companyNameToId = useMemo(
    () => new Map(data.companies.map((c) => [c.name, c.id])),
    [data.companies],
  )

  const filtered = useMemo(() => {
    let list = [...scoped.transactions]

    if (filters.search) {
      const q = filters.search.toLowerCase()
      list = list.filter(
        (t) =>
          t.description.toLowerCase().includes(q) ||
          t.supplierOrClient.toLowerCase().includes(q) ||
          t.notes?.toLowerCase().includes(q),
      )
    }
    if (filters.type !== 'all') list = list.filter((t) => t.type === filters.type)
    if (filters.status !== 'all') list = list.filter((t) => t.status === filters.status)
    if (filters.supplier !== 'all') list = list.filter((t) => t.supplierOrClient === filters.supplier)
    if (filters.dateFrom) list = list.filter((t) => t.dueDate >= filters.dateFrom)
    if (filters.dateTo) list = list.filter((t) => t.dueDate <= filters.dateTo)

    list.sort((a, b) => {
      let cmp = 0
      switch (sortField) {
        case 'value':
          cmp = a.value - b.value
          break
        case 'dueDate':
          cmp = a.dueDate.localeCompare(b.dueDate)
          break
        case 'paymentDate':
          cmp = (a.paymentDate ?? '').localeCompare(b.paymentDate ?? '')
          break
        default:
          cmp = String(a[sortField]).localeCompare(String(b[sortField]))
      }
      return sortDir === 'asc' ? cmp : -cmp
    })

    return list
  }, [scoped.transactions, filters, sortField, sortDir])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page],
  )

  const selectAllChecked = paginated.length > 0 && paginated.every((t) => selectedIds.has(t.id))
  const someSelected = paginated.some((t) => selectedIds.has(t.id))

  const toggleSelectAll = () => {
    if (selectAllChecked) setSelectedIds(new Set())
    else setSelectedIds(new Set(paginated.map((t) => t.id)))
  }

  const clearSelection = () => setSelectedIds(new Set())

  const setQuickFilter = (preset: 'today' | 'week' | 'month' | '3months') => {
    const now = new Date()
    const fmt = (d: Date) => d.toISOString().split('T')[0]
    switch (preset) {
      case 'today':
        setFilters((f) => ({ ...f, dateFrom: fmt(now), dateTo: fmt(now) }))
        break
      case 'week':
        setFilters((f) => ({ ...f, dateFrom: fmt(startOfWeek(now, { weekStartsOn: 0 })), dateTo: fmt(endOfWeek(now, { weekStartsOn: 0 })) }))
        break
      case 'month':
        setFilters((f) => ({ ...f, dateFrom: fmt(startOfMonth(now)), dateTo: fmt(endOfMonth(now)) }))
        break
      case '3months':
        setFilters((f) => ({ ...f, dateFrom: fmt(subMonths(now, 3)), dateTo: fmt(now) }))
        break
    }
  }

  // Reset page when filters change
  const prevFilterKey = useMemo(() => JSON.stringify(filters), [filters])
  useMemo(() => { setPage(1) }, [prevFilterKey])

  const totals = useMemo(() => {
    const pending = filtered.filter((t) => t.status === 'pendente')
    return {
      pagar: pending.filter((t) => t.type === 'pagar').reduce((s, t) => s + t.value, 0),
      receber: pending.filter((t) => t.type === 'receber').reduce((s, t) => s + t.value, 0),
    }
  }, [filtered])

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortField(field)
      setSortDir('asc')
    }
  }

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ArrowUpDown className="ml-1 inline h-3.5 w-3.5 opacity-40" />
    return sortDir === 'asc' ? (
      <ArrowUp className="ml-1 inline h-3.5 w-3.5" />
    ) : (
      <ArrowDown className="ml-1 inline h-3.5 w-3.5" />
    )
  }

  const handleSave = (transaction: Transaction) => {
    const saved = { ...transaction, companyId: resolveCompanyId(transaction.companyId) }
    const isEdit = data.transactions.some((t) => t.id === saved.id)
    setData((prev) => ({
      ...prev,
      transactions: isEdit
        ? prev.transactions.map((t) => (t.id === saved.id ? saved : t))
        : [...prev.transactions, saved],
    }))
    notifySuccess(isEdit ? 'Transação atualizada' : 'Transação adicionada')
  }

  const handleDelete = useCallback((id: string) => {
    const deleted = data.transactions.find((t) => t.id === id)
    if (!deleted) return
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
    }))
    toast('Transação excluída', {
      description: deleted.description,
      action: {
        label: 'Desfazer',
        onClick: () => {
          setData((prev) => ({
            ...prev,
            transactions: [...prev.transactions, deleted],
          }))
          notifySuccess('Exclusão desfeita')
        },
      },
    })
  }, [data.transactions, setData])

  const handleMarkPaid = (transaction: Transaction) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === transaction.id
          ? { ...t, status: 'pago' as const, paymentDate: todayISO() }
          : t,
      ),
    }))
    notifySuccess('Marcado como pago', transaction.description)
  }

  const handleBatchMarkPaid = () => {
    selectedIds.forEach((id) => {
      const t = data.transactions.find((tx) => tx.id === id)
      if (t?.status === 'pendente') handleMarkPaid(t)
    })
    clearSelection()
  }

  const handleBatchDelete = () => {
    const deleted = data.transactions.filter((t) => selectedIds.has(t.id))
    if (deleted.length === 0) return
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => !selectedIds.has(t.id)),
    }))
    toast(`${deleted.length} transação(ões) excluída(s)`, {
      action: {
        label: 'Desfazer',
        onClick: () => {
          setData((prev) => ({
            ...prev,
            transactions: [...prev.transactions, ...deleted],
          }))
        },
      },
    })
    clearSelection()
  }

  const handleBatchExport = () => {
    const selected = data.transactions.filter((t) => selectedIds.has(t.id))
    exportTransactionsExcel({ ...data, transactions: selected }, companyFilter)
    clearSelection()
  }

  const handleImport = (transactions: Transaction[], mode: 'replace' | 'append') => {
    setData((prev) => ({
      ...prev,
      transactions: mode === 'replace' ? transactions : [...prev.transactions, ...transactions],
    }))
  }

  const handleGenerateRecurring = () => {
    const { transactions: newTx, updatedRules } = generateRecurringTransactions(
      data.recurringRules,
      data.transactions,
      companyFilter,
    )
    if (newTx.length === 0) {
      notifySuccess('Nenhum lançamento pendente para gerar')
      return
    }
    setData((prev) => ({
      ...prev,
      transactions: [...prev.transactions, ...newTx],
      recurringRules: prev.recurringRules.map(
        (r) => updatedRules.find((u) => u.id === r.id) ?? r,
      ),
    }))
    notifySuccess(`${newTx.length} lançamento(s) recorrente(s) gerado(s)`)
  }

  const openEdit = (t: Transaction) => {
    setEditing(t)
    setFormOpen(true)
  }

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const getStatusBadge = (t: Transaction) => {
    const overdue = getOverdueDays(t.dueDate, t.status)
    if (t.status === 'pago') return <Badge variant="success">Pago</Badge>
    if (overdue > 0)
      return (
        <Badge variant="destructive">
          Vencido ({overdue}d)
        </Badge>
      )
    return <Badge variant="warning">Pendente</Badge>
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={() => setDeleteTarget(null)}
        title="Excluir transação"
        description="Tem certeza que deseja excluir esta transação?"
        confirmLabel="Excluir"
        onConfirm={() => { if (deleteTarget) handleDelete(deleteTarget) }}
      />

      <ConfirmDialog
        open={markPaidTarget !== null}
        onOpenChange={() => setMarkPaidTarget(null)}
        title="Marcar como pago"
        description={`Confirmar pagamento de ${markPaidTarget ? formatCurrency(markPaidTarget.value) : ''}?`}
        confirmLabel="Confirmar"
        variant="default"
        onConfirm={() => { if (markPaidTarget) handleMarkPaid(markPaidTarget) }}
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Contas a Pagar/Receber</h2>
          <p className="text-muted-foreground">
            {filtered.length} transação(ões) · Pendente: {formatCurrency(totals.pagar)} a pagar ·
            {formatCurrency(totals.receber)} a receber
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => exportTransactionsExcel(data, companyFilter)}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button variant="outline" onClick={() => exportTransactionsPDF(data, companyFilter)}>
            <Download className="mr-2 h-4 w-4" />
            Exportar PDF
          </Button>
          <Button variant="outline" onClick={handleGenerateRecurring} disabled={scoped.recurringRules.filter(r => r.active).length === 0}>
            <Repeat className="mr-2 h-4 w-4" />
            Gerar Recorrentes
          </Button>
          <Button variant="outline" onClick={() => setRecurringOpen(true)}>
            <Repeat className="mr-2 h-4 w-4" />
            Regras
          </Button>
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Importar Planilha
          </Button>
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Adicionar
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por descrição..."
                className="pl-9"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              />
            </div>
            <Select
              value={filters.type}
              onValueChange={(v) => setFilters((f) => ({ ...f, type: v as Filters['type'] }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                <SelectItem value="pagar">Pagar</SelectItem>
                <SelectItem value="receber">Receber</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={filters.status}
              onValueChange={(v) => setFilters((f) => ({ ...f, status: v as Filters['status'] }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os status</SelectItem>
                <SelectItem value="pendente">Pendente</SelectItem>
                <SelectItem value="pago">Pago</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={filters.supplier}
              onValueChange={(v) => setFilters((f) => ({ ...f, supplier: v }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Fornecedor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {suppliers.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex gap-2 lg:col-span-2">
              <Input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
                title="Vencimento de"
              />
              <Input
                type="date"
                value={filters.dateTo}
                onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
                title="Vencimento até"
              />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setQuickFilter('today')}>Hoje</Button>
            <Button variant="outline" size="sm" onClick={() => setQuickFilter('week')}>Esta Semana</Button>
            <Button variant="outline" size="sm" onClick={() => setQuickFilter('month')}>Este Mês</Button>
            <Button variant="outline" size="sm" onClick={() => setQuickFilter('3months')}>Últimos 3 Meses</Button>
          </div>
          {(filters.search ||
            filters.type !== 'all' ||
            filters.status !== 'all' ||
            filters.supplier !== 'all' ||
            filters.dateFrom ||
            filters.dateTo) && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-3"
              onClick={() => setFilters(defaultFilters)}
            >
              Limpar filtros
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Transações</CardTitle>
          <CardDescription>Clique nos cabeçalhos para ordenar</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="w-8 px-1 py-3"></th>
                  <th className="w-10 px-2 py-3">
                    <Checkbox
                      checked={selectAllChecked ? true : someSelected ? 'indeterminate' : false}
                      onCheckedChange={toggleSelectAll}
                      aria-label="Selecionar todos"
                    />
                  </th>
                  {(
                    [
                      ['description', 'Descrição'],
                      ['type', 'Tipo'],
                      ['value', 'Valor'],
                      ['dueDate', 'Vencimento'],
                      ['paymentDate', 'Pagamento'],
                      ['status', 'Status'],
                      ['supplierOrClient', 'Fornecedor/Cliente'],
                    ] as [SortField, string][]
                  ).map(([field, label]) => (
                    <th
                      key={field}
                      className="cursor-pointer whitespace-nowrap px-4 py-3 text-left font-medium hover:bg-muted"
                      onClick={() => toggleSort(field)}
                    >
                      {label}
                      <SortIcon field={field} />
                    </th>
                  ))}
                  {showCompanyBadge && (
                    <th className="px-4 py-3 text-left font-medium">Empresa</th>
                  )}
                  <th className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((t) => {
                  const overdue = isOverdue(t.dueDate, t.status)
                  const isExpanded = expandedIds.has(t.id)
                  const overdueDays = getOverdueDays(t.dueDate, t.status)
                  return (
                    <React.Fragment key={t.id}>
                    <tr
                      className={cn(
                        'border-b border-border/50 transition-colors hover:bg-muted/30',
                        overdue && 'bg-destructive/5',
                      )}
                    >
                      <td className="w-8 px-1 py-3">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => toggleExpand(t.id)}
                          title="Detalhes"
                        >
                          {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </Button>
                      </td>
                      <td className="w-10 px-2 py-3">
                        <Checkbox
                          checked={selectedIds.has(t.id)}
                          onCheckedChange={() => toggleSelect(t.id)}
                          aria-label={`Selecionar ${t.description}`}
                        />
                      </td>
                      <td className="max-w-[200px] px-4 py-3">
                        <p className="truncate font-medium">{t.description}</p>
                        {t.notes && (
                          <p className="truncate text-xs text-muted-foreground">{t.notes}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={t.type === 'pagar' ? 'destructive' : 'success'}>
                          {t.type === 'pagar' ? 'Pagar' : 'Receber'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold">
                        {formatCurrency(t.value)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">{formatDate(t.dueDate)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {formatDate(t.paymentDate)}
                      </td>
                      <td className="px-4 py-3">{getStatusBadge(t)}</td>
                      <td className="max-w-[160px] truncate px-4 py-3">{t.supplierOrClient}</td>
                      {showCompanyBadge && (
                        <td className="px-4 py-3">
                          <CompanyBadge companyId={t.companyId} />
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          {t.attachment && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-primary"
                              onClick={() => window.open(t.attachment, '_blank')}
                              title="Ver anexo"
                            >
                              <Paperclip className="h-4 w-4" />
                            </Button>
                          )}
                          {t.status === 'pendente' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-success"
                              onClick={() => setMarkPaidTarget(t)}
                              title="Marcar como pago"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEdit(t)}
                            title="Editar"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            onClick={() => setDeleteTarget(t.id)}
                            title="Excluir"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-muted/20">
                        <td colSpan={showCompanyBadge ? 12 : 11} className="px-4 py-3">
                          <div className="grid grid-cols-3 gap-4 text-sm">
                            <div>
                              <p className="text-xs text-muted-foreground">Criado em</p>
                              <p className="font-medium">{formatDateTime(t.createdAt)}</p>
                            </div>
                            {overdueDays > 0 && (
                              <div>
                                <p className="text-xs text-muted-foreground">Dias em atraso</p>
                                <p className="font-medium text-destructive">{overdueDays}d</p>
                              </div>
                            )}
                            {t.notes && (
                              <div>
                                <p className="text-xs text-muted-foreground">Observações</p>
                                <p className="font-medium">{t.notes}</p>
                              </div>
                            )}
                            {t.attachment && (
                              <div>
                                <p className="text-xs text-muted-foreground">Anexo</p>
                                <Button
                                  variant="link"
                                  size="sm"
                                  className="h-auto p-0"
                                  onClick={() => window.open(t.attachment, '_blank')}
                                >
                                  Visualizar
                                </Button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                    </React.Fragment>
                  )
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={showCompanyBadge ? 12 : 11} className="px-4 py-12 text-center text-muted-foreground">
                      Nenhuma transação encontrada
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
                label: 'Marcar como Pago',
                onClick: handleBatchMarkPaid,
                disabled: !paginated.some((t) => t.status === 'pendente' && selectedIds.has(t.id)),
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
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </CardContent>
      </Card>

      <FinanceReports transactions={scoped.transactions} />

      {/* Budgets */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Orçamentos do Mês</CardTitle>
            <CardDescription>Metas de gastos por categoria</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => setBudgetDialogOpen(true)}>
            <Plus className="mr-1 h-4 w-4" />
            Novo Orçamento
          </Button>
        </CardHeader>
        <CardContent>
          {(() => {
            const budgets = getBudgetStatus(data, companyFilter)
            if (budgets.length === 0) return <p className="py-4 text-center text-sm text-muted-foreground">Nenhum orçamento definido para este mês.</p>
            const { totalLimit, totalSpent } = getTotalBudgetProgress(budgets)
            const totalPct = totalLimit > 0 ? Math.min((totalSpent / totalLimit) * 100, 100) : 0
            const totalColor = totalPct > 90 ? 'bg-destructive' : totalPct > 70 ? 'bg-warning' : 'bg-success'
            return (
              <div className="space-y-4">
                <div>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium">Total</span>
                    <span className="text-muted-foreground">{formatCurrency(totalSpent)} / {formatCurrency(totalLimit)}</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-muted">
                    <div className={cn('h-full rounded-full transition-all', totalColor)} style={{ width: `${totalPct}%` }} />
                  </div>
                </div>
                {budgets.map((b) => {
                  const pct = b.limit > 0 ? Math.min((b.spent / b.limit) * 100, 100) : 0
                  const barColor = pct > 90 ? 'bg-destructive' : pct > 70 ? 'bg-warning' : 'bg-success'
                  return (
                    <div key={b.id}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span>{b.category}</span>
                        <span className="text-muted-foreground">{formatCurrency(b.spent)} / {formatCurrency(b.limit)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className={cn('h-full rounded-full transition-all', barColor)} style={{ width: `${pct}%` }} />
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 shrink-0 text-destructive"
                          onClick={() => setData((prev) => ({ ...prev, budgets: deleteBudget(prev.budgets, b.id) }))}
                          title="Remover orçamento"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )
          })()}
        </CardContent>
      </Card>

      {/* Budget Dialog */}
      <BudgetDialog
        open={budgetDialogOpen}
        onOpenChange={setBudgetDialogOpen}
        companyId={resolveCompanyId()}
        onSave={(budgetData) => {
          setData((prev) => ({ ...prev, budgets: upsertBudget(prev.budgets, budgetData) }))
        }}
      />

      <TransactionFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        transaction={editing}
        showCompanyField={showCompanyBadge}
        onSave={handleSave}
      />

      <ExcelImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        companyId={resolveCompanyId()}
        companyNameToId={companyNameToId}
        onImport={handleImport}
      />

      <RecurringRuleDialog open={recurringOpen} onOpenChange={setRecurringOpen} />
    </div>
  )
}
