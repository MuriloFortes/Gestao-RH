import { useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Package,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Truck,
  Wallet,
} from 'lucide-react'
import type { PurchaseCategory, PurchaseNeed, PurchaseStatus, Quote } from '@/types'
import { useScopedData } from '@/context/DataContext'
import { generateId } from '@/lib/utils'
import { exportPurchasesExcel } from '@/services/exportService'
import { exportPurchasesPDF } from '@/services/pdfService'
import { CompanyBadge } from '@/components/common/CompanySelector'
import {
  CATEGORY_LABELS,
  DELIVERY_STATUS_LABELS,
  PURCHASE_STATUS_LABELS,
  createTransactionFromQuote,
  getDeliveries,
  getDeliveriesToday,
  getEffectiveDeliveryStatus,
  getQuoteTotal,
  getUniqueSuppliersFromQuotes,
  isCheapestQuote,
} from '@/services/purchaseService'
import { isDueToday, todayISO } from '@/utils/dateUtils'
import { formatCurrency, formatDate } from '@/utils/formatters'
import { notifyInfo, notifySuccess } from '@/services/notificationService'
import { toast } from 'sonner'
import { PurchaseNeedFormDialog } from '@/components/purchases/PurchaseNeedFormDialog'
import { QuoteFormDialog } from '@/components/purchases/QuoteFormDialog'
import { SimpleExcelImport } from '@/components/common/SimpleExcelImport'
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
import { Checkbox } from '@/components/ui/checkbox'
import { BatchActionsBar } from '@/components/common/BatchActionsBar'
import { cn } from '@/lib/utils'

const purchaseStatusVariant: Record<
  PurchaseStatus,
  'secondary' | 'warning' | 'default' | 'success'
> = {
  nao_comprado: 'secondary',
  em_cotacao: 'warning',
  comprado: 'default',
  entregue: 'success',
}

const deliveryStatusVariant: Record<string, 'secondary' | 'warning' | 'success' | 'destructive'> = {
  prevista: 'secondary',
  recebida: 'success',
  atrasada: 'destructive',
}

export function PurchasesModule() {
  const {
    data,
    scoped,
    setData,
    companyFilter,
    showCompanyBadge,
    resolveCompanyId,
  } = useScopedData()

  const [needSearch, setNeedSearch] = useState('')
  const [needCategory, setNeedCategory] = useState<PurchaseCategory | 'all'>('all')
  const [needStatus, setNeedStatus] = useState<PurchaseStatus | 'all'>('all')
  const [needSortField, setNeedSortField] = useState<string>('productName')
  const [needSortDir, setNeedSortDir] = useState<'asc' | 'desc'>('asc')
  const [quoteSortField, setQuoteSortField] = useState<string>('supplier')
  const [quoteSortDir, setQuoteSortDir] = useState<'asc' | 'desc'>('asc')

  const [quoteProductFilter, setQuoteProductFilter] = useState<string>('all')
  const [quoteSupplierFilter, setQuoteSupplierFilter] = useState<string>('all')
  const [compareProductId, setCompareProductId] = useState<string>('none')

  const [needFormOpen, setNeedFormOpen] = useState(false)
  const [quoteFormOpen, setQuoteFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editingNeed, setEditingNeed] = useState<PurchaseNeed | null>(null)
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null)
  const [defaultProductId, setDefaultProductId] = useState<string>()
  const [deleteNeedTarget, setDeleteNeedTarget] = useState<string | null>(null)
  const [deleteQuoteTarget, setDeleteQuoteTarget] = useState<string | null>(null)
  const [useQuoteTarget, setUseQuoteTarget] = useState<Quote | null>(null)
  const [selectedNeedIds, setSelectedNeedIds] = useState<Set<string>>(new Set())
  const [selectedQuoteIds, setSelectedQuoteIds] = useState<Set<string>>(new Set())

  const toggleNeedSelect = (id: string) => {
    setSelectedNeedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleQuoteSelect = (id: string) => {
    setSelectedQuoteIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const suppliers = useMemo(
    () => getUniqueSuppliersFromQuotes(scoped.quotes),
    [scoped.quotes],
  )

  const allSupplierSuggestions = useMemo(() => {
    const fromTx = scoped.transactions.map((t) => t.supplierOrClient.trim()).filter(Boolean)
    return [...new Set([...suppliers, ...fromTx])].sort()
  }, [scoped.transactions, suppliers])

  const filteredNeeds = useMemo(() => {
    return scoped.purchaseNeeds
      .filter((n) => {
        if (needSearch) {
          const q = needSearch.toLowerCase()
          if (!n.productName.toLowerCase().includes(q) && !n.notes?.toLowerCase().includes(q)) {
            return false
          }
        }
        if (needCategory !== 'all' && n.category !== needCategory) return false
        if (needStatus !== 'all' && n.status !== needStatus) return false
        return true
      })
      .sort((a, b) => {
        let cmp = String(a[needSortField as keyof PurchaseNeed] ?? '').localeCompare(
          String(b[needSortField as keyof PurchaseNeed] ?? ''),
        )
        return needSortDir === 'asc' ? cmp : -cmp
      })
  }, [scoped.purchaseNeeds, needSearch, needCategory, needStatus, needSortField, needSortDir])

  const filteredQuotes = useMemo(() => {
    return scoped.quotes
      .filter((q) => {
        if (quoteProductFilter !== 'all' && q.productId !== quoteProductFilter) return false
        if (quoteSupplierFilter !== 'all' && q.supplier !== quoteSupplierFilter) return false
        return true
      })
      .sort((a, b) => {
        let cmp = String(a[quoteSortField as keyof Quote] ?? '').localeCompare(
          String(b[quoteSortField as keyof Quote] ?? ''),
        )
        return quoteSortDir === 'asc' ? cmp : -cmp
      })
  }, [scoped.quotes, quoteProductFilter, quoteSupplierFilter, quoteSortField, quoteSortDir])

  const needSelectAll = filteredNeeds.length > 0 && filteredNeeds.every((n) => selectedNeedIds.has(n.id))
  const needSomeSelected = filteredNeeds.some((n) => selectedNeedIds.has(n.id))
  const quoteSelectAll = filteredQuotes.length > 0 && filteredQuotes.every((q) => selectedQuoteIds.has(q.id))
  const quoteSomeSelected = filteredQuotes.some((q) => selectedQuoteIds.has(q.id))

  const toggleNeedSelectAll = () => {
    if (needSelectAll) setSelectedNeedIds(new Set())
    else setSelectedNeedIds(new Set(filteredNeeds.map((n) => n.id)))
  }

  const toggleQuoteSelectAll = () => {
    if (quoteSelectAll) setSelectedQuoteIds(new Set())
    else setSelectedQuoteIds(new Set(filteredQuotes.map((q) => q.id)))
  }

  const clearNeedSelection = () => setSelectedNeedIds(new Set())
  const clearQuoteSelection = () => setSelectedQuoteIds(new Set())

  const comparisonQuotes = useMemo(() => {
    if (!compareProductId || compareProductId === 'none') return []
    return scoped.quotes
      .filter((q) => q.productId === compareProductId)
      .sort((a, b) => getQuoteTotal(a) - getQuoteTotal(b))
  }, [scoped.quotes, compareProductId])

  const deliveries = useMemo(() => getDeliveries(scoped.quotes), [scoped.quotes])
  const deliveriesToday = useMemo(() => getDeliveriesToday(scoped.quotes), [scoped.quotes])

  const getProductName = (productId: string) =>
    scoped.purchaseNeeds.find((p) => p.id === productId)?.productName ?? 'Produto removido'

  const quoteCountByProduct = (productId: string) =>
    scoped.quotes.filter((q) => q.productId === productId).length

  const toggleNeedSort = (field: string) => {
    if (needSortField === field) setNeedSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setNeedSortField(field)
      setNeedSortDir('asc')
    }
  }

  const toggleQuoteSort = (field: string) => {
    if (quoteSortField === field) setQuoteSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setQuoteSortField(field)
      setQuoteSortDir('asc')
    }
  }

  const NeedSortIcon = ({ field }: { field: string }) => {
    if (needSortField !== field) return <ArrowUpDown className="ml-1 inline h-3.5 w-3.5 opacity-40" />
    return needSortDir === 'asc' ? (
      <ArrowUp className="ml-1 inline h-3.5 w-3.5" />
    ) : (
      <ArrowDown className="ml-1 inline h-3.5 w-3.5" />
    )
  }

  const QuoteSortIcon = ({ field }: { field: string }) => {
    if (quoteSortField !== field) return <ArrowUpDown className="ml-1 inline h-3.5 w-3.5 opacity-40" />
    return quoteSortDir === 'asc' ? (
      <ArrowUp className="ml-1 inline h-3.5 w-3.5" />
    ) : (
      <ArrowDown className="ml-1 inline h-3.5 w-3.5" />
    )
  }

  // --- Need CRUD ---
  const handleSaveNeed = (need: PurchaseNeed) => {
    const saved = { ...need, companyId: resolveCompanyId(need.companyId) }
    const isEdit = data.purchaseNeeds.some((n) => n.id === saved.id)
    setData((prev) => ({
      ...prev,
      purchaseNeeds: isEdit
        ? prev.purchaseNeeds.map((n) => (n.id === saved.id ? saved : n))
        : [...prev.purchaseNeeds, saved],
    }))
    notifySuccess(isEdit ? 'Necessidade atualizada' : 'Necessidade adicionada')
  }

  const handleImportNeeds = (rows: Record<string, string>[], mode: 'replace' | 'append') => {
    const needs: PurchaseNeed[] = rows.map((r) => ({
      id: generateId(),
      companyId: resolveCompanyId(),
      productName: r.produto || r.productName || '',
      category: (r.categoria || r.category || 'outros') as PurchaseCategory,
      quantity: Number(r.quantidade || r.quantity || 0),
      unit: r.unidade || r.unit || 'un',
      status: (r.status || 'nao_comprado') as PurchaseStatus,
      createdAt: todayISO(),
      notes: r.observacoes || r.notes || undefined,
    }))
    setData((prev) => ({
      ...prev,
      purchaseNeeds: mode === 'replace' ? needs : [...prev.purchaseNeeds, ...needs],
    }))
    notifySuccess(`${needs.length} necessidade(s) importada(s)`)
  }

  const handleDeleteNeed = (id: string) => {
    setDeleteNeedTarget(id)
  }

  // --- Quote CRUD ---
  const handleSaveQuote = (quote: Quote) => {
    const saved = { ...quote, companyId: resolveCompanyId(quote.companyId) }
    const isEdit = data.quotes.some((q) => q.id === saved.id)
    setData((prev) => {
      const quotes = isEdit
        ? prev.quotes.map((q) => (q.id === saved.id ? saved : q))
        : [...prev.quotes, saved]

      const purchaseNeeds = prev.purchaseNeeds.map((n) =>
        n.id === saved.productId && n.status === 'nao_comprado'
          ? { ...n, status: 'em_cotacao' as const }
          : n,
      )

      return { ...prev, quotes, purchaseNeeds }
    })
    notifySuccess(isEdit ? 'Cotação atualizada' : 'Cotação adicionada')
  }

  const confirmDeleteNeed = (id: string) => {
    const deletedNeed = data.purchaseNeeds.find((n) => n.id === id)
    const deletedQuotes = data.quotes.filter((q) => q.productId === id)
    if (!deletedNeed) return
    setData((prev) => ({
      ...prev,
      purchaseNeeds: prev.purchaseNeeds.filter((n) => n.id !== id),
      quotes: prev.quotes.filter((q) => q.productId !== id),
    }))
    toast('Necessidade excluída', {
      description: deletedNeed.productName,
      action: {
        label: 'Desfazer',
        onClick: () => {
          setData((prev) => ({
            ...prev,
            purchaseNeeds: [...prev.purchaseNeeds, deletedNeed],
            quotes: [...prev.quotes, ...deletedQuotes],
          }))
        },
      },
    })
  }

  const handleDeleteQuote = (id: string) => {
    setDeleteQuoteTarget(id)
  }

  const confirmDeleteQuote = (id: string) => {
    const deleted = data.quotes.find((q) => q.id === id)
    if (!deleted) return
    setData((prev) => ({
      ...prev,
      quotes: prev.quotes.filter((q) => q.id !== id),
    }))
    toast('Cotação excluída', {
      description: deleted.supplier,
      action: {
        label: 'Desfazer',
        onClick: () => {
          setData((prev) => ({
            ...prev,
            quotes: [...prev.quotes, deleted],
          }))
        },
      },
    })
  }

  const handleBatchDeleteNeeds = () => {
    const deleted = data.purchaseNeeds.filter((n) => selectedNeedIds.has(n.id))
    const deletedQuotes = data.quotes.filter((q) => selectedNeedIds.has(q.productId))
    if (deleted.length === 0) return
    setData((prev) => ({
      ...prev,
      purchaseNeeds: prev.purchaseNeeds.filter((n) => !selectedNeedIds.has(n.id)),
      quotes: prev.quotes.filter((q) => !selectedNeedIds.has(q.productId)),
    }))
    toast(`${deleted.length} necessidade(s) excluída(s)`, {
      action: {
        label: 'Desfazer',
        onClick: () => {
          setData((prev) => ({
            ...prev,
            purchaseNeeds: [...prev.purchaseNeeds, ...deleted],
            quotes: [...prev.quotes, ...deletedQuotes],
          }))
        },
      },
    })
    clearNeedSelection()
  }

  const handleBatchExportNeeds = () => {
    exportPurchasesExcel(
      {
        ...data,
        purchaseNeeds: data.purchaseNeeds.filter((n) => selectedNeedIds.has(n.id)),
        quotes: [],
      },
      companyFilter,
    )
    clearNeedSelection()
  }

  const handleBatchDeleteQuotes = () => {
    const deleted = data.quotes.filter((q) => selectedQuoteIds.has(q.id))
    if (deleted.length === 0) return
    setData((prev) => ({
      ...prev,
      quotes: prev.quotes.filter((q) => !selectedQuoteIds.has(q.id)),
    }))
    toast(`${deleted.length} cotação(ões) excluída(s)`, {
      action: {
        label: 'Desfazer',
        onClick: () => {
          setData((prev) => ({
            ...prev,
            quotes: [...prev.quotes, ...deleted],
          }))
        },
      },
    })
    clearQuoteSelection()
  }

  const handleBatchExportQuotes = () => {
    exportPurchasesExcel(
      {
        ...data,
        purchaseNeeds: [],
        quotes: data.quotes.filter((q) => selectedQuoteIds.has(q.id)),
      },
      companyFilter,
    )
    clearQuoteSelection()
  }

  const handleUseQuote = (quote: Quote) => {
    setUseQuoteTarget(quote)
  }

  const confirmUseQuote = (quote: Quote) => {
    const product = scoped.purchaseNeeds.find((p) => p.id === quote.productId)
    if (!product) {
      notifyInfo('Produto não encontrado')
      return
    }

    const transaction = createTransactionFromQuote(quote, product)
    setData((prev) => ({
      ...prev,
      transactions: [...prev.transactions, transaction],
      purchaseNeeds: prev.purchaseNeeds.map((n) =>
        n.id === product.id ? { ...n, status: 'comprado' as const } : n,
      ),
    }))
    notifySuccess('Conta a pagar criada', 'Verifique o módulo de Contas.')
  }

  const handleMarkReceived = (quote: Quote) => {
    setData((prev) => ({
      ...prev,
      quotes: prev.quotes.map((q) =>
        q.id === quote.id
          ? {
              ...q,
              deliveryStatus: 'recebida' as const,
              actualReceiptDate: todayISO(),
            }
          : q,
      ),
      purchaseNeeds: prev.purchaseNeeds.map((n) =>
        n.id === quote.productId ? { ...n, status: 'entregue' as const } : n,
      ),
    }))
    notifySuccess('Entrega registrada', getProductName(quote.productId))
  }

  const openNewQuote = (productId?: string) => {
    setEditingQuote(null)
    setDefaultProductId(productId)
    setQuoteFormOpen(true)
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={deleteNeedTarget !== null}
        onOpenChange={() => setDeleteNeedTarget(null)}
        title="Excluir necessidade"
        description={
          deleteNeedTarget && data.quotes.some((q) => q.productId === deleteNeedTarget)
            ? 'Este produto possui cotações. Excluir mesmo assim?'
            : 'Excluir esta necessidade de compra?'
        }
        confirmLabel="Excluir"
        onConfirm={() => { if (deleteNeedTarget) confirmDeleteNeed(deleteNeedTarget) }}
      />

      <ConfirmDialog
        open={deleteQuoteTarget !== null}
        onOpenChange={() => setDeleteQuoteTarget(null)}
        title="Excluir cotação"
        description="Excluir esta cotação?"
        confirmLabel="Excluir"
        onConfirm={() => { if (deleteQuoteTarget) confirmDeleteQuote(deleteQuoteTarget) }}
      />

      <ConfirmDialog
        open={useQuoteTarget !== null}
        onOpenChange={() => setUseQuoteTarget(null)}
        title="Usar cotação"
        description={
          useQuoteTarget
            ? `Criar conta a pagar de ${formatCurrency(getQuoteTotal(useQuoteTarget))} para ${useQuoteTarget.supplier}?`
            : ''
        }
        confirmLabel="Confirmar"
        variant="default"
        onConfirm={() => { if (useQuoteTarget) confirmUseQuote(useQuoteTarget) }}
      />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Compras e Fornecedores</h2>
          <p className="text-muted-foreground">
            Necessidades, cotações comparativas e controle de entregas
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => exportPurchasesExcel(data, companyFilter)}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button variant="outline" onClick={() => exportPurchasesPDF(data, companyFilter)}>
            <Download className="mr-2 h-4 w-4" />
            Exportar PDF
          </Button>
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Importar
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-l-4 border-l-primary">
          <CardHeader className="pb-2">
            <CardDescription>Necessidades cadastradas</CardDescription>
            <CardTitle className="text-2xl">{scoped.purchaseNeeds.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-l-4 border-l-warning">
          <CardHeader className="pb-2">
            <CardDescription>Cotações ativas</CardDescription>
            <CardTitle className="text-2xl">{scoped.quotes.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card
          className={cn(
            'border-l-4',
            deliveriesToday.length > 0 ? 'border-l-destructive' : 'border-l-success',
          )}
        >
          <CardHeader className="pb-2">
            <CardDescription>Entregas hoje</CardDescription>
            <CardTitle className="text-2xl">{deliveriesToday.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Tabs defaultValue="needs">
        <TabsList className="flex h-auto flex-wrap gap-1">
          <TabsTrigger value="needs">
            <ShoppingCart className="mr-2 h-4 w-4" />
            Necessidades
          </TabsTrigger>
          <TabsTrigger value="quotes">
            <Package className="mr-2 h-4 w-4" />
            Cotações
          </TabsTrigger>
          <TabsTrigger value="deliveries">
            <Truck className="mr-2 h-4 w-4" />
            Entregas
            {deliveriesToday.length > 0 && (
              <Badge variant="destructive" className="ml-2 h-5 px-1.5 text-[10px]">
                {deliveriesToday.length}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* NEEDS TAB */}
        <TabsContent value="needs" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-wrap gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar produto..."
                  className="pl-9"
                  value={needSearch}
                  onChange={(e) => setNeedSearch(e.target.value)}
                />
              </div>
              <Select
                value={needCategory}
                onValueChange={(v) => setNeedCategory(v as PurchaseCategory | 'all')}
              >
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Categorias</SelectItem>
                  {(Object.keys(CATEGORY_LABELS) as PurchaseCategory[]).map((c) => (
                    <SelectItem key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={needStatus}
                onValueChange={(v) => setNeedStatus(v as PurchaseStatus | 'all')}
              >
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Status</SelectItem>
                  {(Object.keys(PURCHASE_STATUS_LABELS) as PurchaseStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {PURCHASE_STATUS_LABELS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={() => {
                setEditingNeed(null)
                setNeedFormOpen(true)
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Adicionar
            </Button>
          </div>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/50">
                        <th className="w-10 px-2 py-3">
                          <Checkbox
                            checked={needSelectAll ? true : needSomeSelected ? 'indeterminate' : false}
                            onCheckedChange={toggleNeedSelectAll}
                            aria-label="Selecionar todas"
                          />
                        </th>
                        <th className="cursor-pointer px-4 py-3 text-left font-medium hover:bg-muted" onClick={() => toggleNeedSort('productName')}>
                          Produto<NeedSortIcon field="productName" />
                        </th>
                        {showCompanyBadge && (
                          <th className="px-4 py-3 text-left font-medium">Empresa</th>
                        )}
                        <th className="cursor-pointer px-4 py-3 text-left font-medium hover:bg-muted" onClick={() => toggleNeedSort('category')}>
                          Categoria<NeedSortIcon field="category" />
                        </th>
                        <th className="cursor-pointer px-4 py-3 text-right font-medium hover:bg-muted" onClick={() => toggleNeedSort('quantity')}>
                          Qtd.<NeedSortIcon field="quantity" />
                        </th>
                        <th className="px-4 py-3 text-left font-medium">Unidade</th>
                        <th className="cursor-pointer px-4 py-3 text-left font-medium hover:bg-muted" onClick={() => toggleNeedSort('status')}>
                          Status<NeedSortIcon field="status" />
                        </th>
                        <th className="px-4 py-3 text-left font-medium">Cotações</th>
                        <th className="cursor-pointer px-4 py-3 text-left font-medium hover:bg-muted" onClick={() => toggleNeedSort('createdAt')}>
                          Criado em<NeedSortIcon field="createdAt" />
                        </th>
                        <th className="px-4 py-3 text-right font-medium">Ações</th>
                      </tr>
                    </thead>
                  <tbody>
                    {filteredNeeds.map((need) => (
                      <tr key={need.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="w-10 px-2 py-3">
                          <Checkbox
                            checked={selectedNeedIds.has(need.id)}
                            onCheckedChange={() => toggleNeedSelect(need.id)}
                            aria-label={`Selecionar ${need.productName}`}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium">{need.productName}</p>
                          {need.notes && (
                            <p className="text-xs text-muted-foreground">{need.notes}</p>
                          )}
                        </td>
                        {showCompanyBadge && (
                          <td className="px-4 py-3">
                            <CompanyBadge companyId={need.companyId} />
                          </td>
                        )}
                        <td className="px-4 py-3">
                          <Badge variant="secondary">{CATEGORY_LABELS[need.category]}</Badge>
                        </td>
                        <td className="px-4 py-3 text-right">{need.quantity}</td>
                        <td className="px-4 py-3">{need.unit}</td>
                        <td className="px-4 py-3">
                          <Badge variant={purchaseStatusVariant[need.status]}>
                            {PURCHASE_STATUS_LABELS[need.status]}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            className="text-primary hover:underline"
                            onClick={() => {
                              setCompareProductId(need.id)
                              setQuoteProductFilter(need.id)
                            }}
                          >
                            {quoteCountByProduct(need.id)} cotação(ões)
                          </button>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {formatDate(need.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              title="Nova cotação"
                              onClick={() => openNewQuote(need.id)}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => {
                                setEditingNeed(need)
                                setNeedFormOpen(true)
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive"
                              onClick={() => handleDeleteNeed(need.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredNeeds.length === 0 && (
                      <tr>
                        <td colSpan={showCompanyBadge ? 10 : 9} className="px-4 py-12 text-center text-muted-foreground">
                          Nenhuma necessidade encontrada
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <BatchActionsBar
                selectedCount={selectedNeedIds.size}
                onClear={clearNeedSelection}
                actions={[
                  {
                    label: 'Excluir',
                    variant: 'destructive',
                    onClick: handleBatchDeleteNeeds,
                  },
                  {
                    label: 'Exportar Selecionados',
                    variant: 'outline',
                    onClick: handleBatchExportNeeds,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* QUOTES TAB */}
        <TabsContent value="quotes" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <Select value={quoteProductFilter} onValueChange={setQuoteProductFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Produto" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os produtos</SelectItem>
                  {scoped.purchaseNeeds.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.productName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={quoteSupplierFilter} onValueChange={setQuoteSupplierFilter}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Fornecedor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Fornecedores</SelectItem>
                  {suppliers.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={compareProductId} onValueChange={setCompareProductId}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Comparar produto..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sem comparação</SelectItem>
                  {scoped.purchaseNeeds.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.productName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={() => openNewQuote()} disabled={scoped.purchaseNeeds.length === 0}>
              <Plus className="mr-2 h-4 w-4" />
              Nova cotação
            </Button>
          </div>

          {compareProductId && compareProductId !== 'none' && comparisonQuotes.length > 0 && (
            <Card className="border-primary/30 bg-primary/5">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Comparação: {getProductName(compareProductId)}
                </CardTitle>
                <CardDescription>
                  Destaque verde = menor valor total entre as cotações
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {comparisonQuotes.map((q) => {
                    const cheapest = isCheapestQuote(scoped.quotes, q)
                    return (
                      <div
                        key={q.id}
                        className={cn(
                          'rounded-lg border p-3',
                          cheapest
                            ? 'border-success bg-success/10 ring-2 ring-success/30'
                            : 'border-border bg-card',
                        )}
                      >
                        <div className="flex items-start justify-between">
                          <p className="font-medium">{q.supplier}</p>
                          {cheapest && (
                            <Badge variant="success" className="text-[10px]">
                              Mais barata
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-lg font-bold">{formatCurrency(getQuoteTotal(q))}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatCurrency(q.unitPrice)}/un · {q.quotedQuantity} un · {q.deliveryDays}d
                        </p>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/50">
                        <th className="w-10 px-2 py-3">
                          <Checkbox
                            checked={quoteSelectAll ? true : quoteSomeSelected ? 'indeterminate' : false}
                            onCheckedChange={toggleQuoteSelectAll}
                            aria-label="Selecionar todas"
                          />
                        </th>
                        <th className="cursor-pointer px-4 py-3 text-left font-medium hover:bg-muted" onClick={() => toggleQuoteSort('productId')}>
                          Produto<QuoteSortIcon field="productId" />
                        </th>
                        {showCompanyBadge && (
                          <th className="px-4 py-3 text-left font-medium">Empresa</th>
                        )}
                        <th className="cursor-pointer px-4 py-3 text-left font-medium hover:bg-muted" onClick={() => toggleQuoteSort('supplier')}>
                          Fornecedor<QuoteSortIcon field="supplier" />
                        </th>
                        <th className="cursor-pointer px-4 py-3 text-right font-medium hover:bg-muted" onClick={() => toggleQuoteSort('unitPrice')}>
                          Unit.<QuoteSortIcon field="unitPrice" />
                        </th>
                        <th className="cursor-pointer px-4 py-3 text-right font-medium hover:bg-muted" onClick={() => toggleQuoteSort('quotedQuantity')}>
                          Qtd.<QuoteSortIcon field="quotedQuantity" />
                        </th>
                        <th className="px-4 py-3 text-right font-medium">Total</th>
                        <th className="cursor-pointer px-4 py-3 text-left font-medium hover:bg-muted" onClick={() => toggleQuoteSort('deliveryDays')}>
                          Prazo<QuoteSortIcon field="deliveryDays" />
                        </th>
                        <th className="cursor-pointer px-4 py-3 text-left font-medium hover:bg-muted" onClick={() => toggleQuoteSort('validityDate')}>
                          Validade<QuoteSortIcon field="validityDate" />
                        </th>
                        <th className="px-4 py-3 text-right font-medium">Ações</th>
                      </tr>
                    </thead>
                  <tbody>
                    {filteredQuotes.map((quote) => {
                      const cheapest = isCheapestQuote(scoped.quotes, quote)
                      return (
                        <tr
                          key={quote.id}
                          className={cn(
                            'border-b border-border/50 hover:bg-muted/30',
                            cheapest && 'bg-success/5',
                          )}
                        >
                          <td className="w-10 px-2 py-3">
                            <Checkbox
                              checked={selectedQuoteIds.has(quote.id)}
                              onCheckedChange={() => toggleQuoteSelect(quote.id)}
                              aria-label={`Selecionar cotação ${quote.supplier}`}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium">{getProductName(quote.productId)}</p>
                            {cheapest && (
                              <Badge variant="success" className="mt-1 text-[10px]">
                                Mais barata
                              </Badge>
                            )}
                          </td>
                          {showCompanyBadge && (
                            <td className="px-4 py-3">
                              <CompanyBadge companyId={quote.companyId} />
                            </td>
                          )}
                          <td className="px-4 py-3">{quote.supplier}</td>
                          <td className="px-4 py-3 text-right">{formatCurrency(quote.unitPrice)}</td>
                          <td className="px-4 py-3 text-right">{quote.quotedQuantity}</td>
                          <td className="px-4 py-3 text-right font-semibold">
                            {formatCurrency(getQuoteTotal(quote))}
                          </td>
                          <td className="px-4 py-3">{quote.deliveryDays} dias</td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {formatDate(quote.validityDate)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-primary"
                                title="Usar cotação (criar conta a pagar)"
                                onClick={() => handleUseQuote(quote)}
                              >
                                <Wallet className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => {
                                  setEditingQuote(quote)
                                  setQuoteFormOpen(true)
                                }}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive"
                                onClick={() => handleDeleteQuote(quote.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                    {filteredQuotes.length === 0 && (
                      <tr>
                        <td colSpan={showCompanyBadge ? 10 : 9} className="px-4 py-12 text-center text-muted-foreground">
                          Nenhuma cotação encontrada
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <BatchActionsBar
                selectedCount={selectedQuoteIds.size}
                onClear={clearQuoteSelection}
                actions={[
                  {
                    label: 'Excluir',
                    variant: 'destructive',
                    onClick: handleBatchDeleteQuotes,
                  },
                  {
                    label: 'Exportar Selecionados',
                    variant: 'outline',
                    onClick: handleBatchExportQuotes,
                  },
                ]}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* DELIVERIES TAB */}
        <TabsContent value="deliveries" className="space-y-4">
          {deliveriesToday.length > 0 && (
            <div className="rounded-lg border border-warning/40 bg-warning/10 p-4">
              <p className="font-medium text-yellow-800">
                {deliveriesToday.length} entrega(s) programada(s) para hoje
              </p>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Controle de Entregas</CardTitle>
              <CardDescription>
                Acompanhe entregas previstas, atrasadas e recebidas
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="px-4 py-3 text-left font-medium">Produto</th>
                      <th className="px-4 py-3 text-left font-medium">Fornecedor</th>
                      <th className="px-4 py-3 text-left font-medium">Entrega prevista</th>
                      <th className="px-4 py-3 text-left font-medium">Recebimento</th>
                      <th className="px-4 py-3 text-left font-medium">Status</th>
                      <th className="px-4 py-3 text-right font-medium">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveries.map((quote) => {
                      const status = getEffectiveDeliveryStatus(quote)
                      const isToday =
                        quote.expectedDeliveryDate && isDueToday(quote.expectedDeliveryDate)
                      return (
                        <tr
                          key={quote.id}
                          className={cn(
                            'border-b border-border/50 hover:bg-muted/30',
                            status === 'atrasada' && 'bg-destructive/5',
                            isToday && status !== 'recebida' && 'bg-warning/10',
                          )}
                        >
                          <td className="px-4 py-3 font-medium">
                            {getProductName(quote.productId)}
                          </td>
                          <td className="px-4 py-3">{quote.supplier}</td>
                          <td className="px-4 py-3">
                            {formatDate(quote.expectedDeliveryDate)}
                            {isToday && status !== 'recebida' && (
                              <Badge variant="warning" className="ml-2 text-[10px]">
                                Hoje
                              </Badge>
                            )}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {formatDate(quote.actualReceiptDate)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={deliveryStatusVariant[status]}>
                              {DELIVERY_STATUS_LABELS[status]}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-1">
                              {status !== 'recebida' && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-8 text-success"
                                  onClick={() => handleMarkReceived(quote)}
                                >
                                  <CheckCircle2 className="mr-1 h-4 w-4" />
                                  Recebida
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => {
                                  setEditingQuote(quote)
                                  setQuoteFormOpen(true)
                                }}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                    {deliveries.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                          Nenhuma entrega com data prevista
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

      <PurchaseNeedFormDialog
        open={needFormOpen}
        onOpenChange={setNeedFormOpen}
        item={editingNeed}
        showCompanyField={showCompanyBadge}
        onSave={handleSaveNeed}
      />

      <QuoteFormDialog
        open={quoteFormOpen}
        onOpenChange={setQuoteFormOpen}
        quote={editingQuote}
        products={scoped.purchaseNeeds}
        defaultProductId={defaultProductId}
        supplierSuggestions={allSupplierSuggestions}
        showCompanyField={showCompanyBadge}
        onSave={handleSaveQuote}
      />

      <SimpleExcelImport
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Necessidades de Compra"
        columns={[
          { key: 'productName', label: 'Produto', required: true },
          { key: 'category', label: 'Categoria' },
          { key: 'quantity', label: 'Quantidade' },
          { key: 'unit', label: 'Unidade' },
          { key: 'status', label: 'Status' },
          { key: 'notes', label: 'Observações' },
        ]}
        onImport={handleImportNeeds}
      />
    </div>
  )
}
