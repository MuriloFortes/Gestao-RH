import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Download,
  FileSpreadsheet,
  History,
  Package,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react'
import type { InventoryCategory, InventoryItem, StockMovementType } from '@/types'
import { useScopedData } from '@/context/DataContext'
import { exportInventoryExcel } from '@/services/exportService'
import { exportInventoryPDF } from '@/services/pdfService'
import { CompanyBadge } from '@/components/common/CompanySelector'
import {
  INVENTORY_CATEGORY_LABELS,
  STOCK_LEVEL_LABELS,
  applyMovement,
  createPurchaseNeedFromItem,
  getInventoryStats,
  getMovementsForItem,
  getStockLevel,
  getSuggestedReorderQuantity,
} from '@/services/inventoryService'
import { formatDate } from '@/utils/formatters'
import { todayISO } from '@/utils/dateUtils'
import { notifyInfo, notifySuccess } from '@/services/notificationService'
import { toast } from 'sonner'
import { InventoryItemFormDialog } from '@/components/inventory/InventoryItemFormDialog'
import { StockMovementDialog } from '@/components/inventory/StockMovementDialog'
import { SimpleExcelImport } from '@/components/common/SimpleExcelImport'
import { generateId } from '@/lib/utils'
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
import { Pagination } from '@/components/ui/pagination'
import { BatchActionsBar } from '@/components/common/BatchActionsBar'
import { cn } from '@/lib/utils'

const stockLevelVariant: Record<string, 'success' | 'warning' | 'destructive'> = {
  ok: 'success',
  baixo: 'warning',
  critico: 'destructive',
}

const movementTypeLabel: Record<StockMovementType, string> = {
  entrada: 'Entrada',
  saida: 'Saída',
  ajuste: 'Ajuste',
}

export function InventoryModule() {
  const {
    data,
    scoped,
    setData,
    companyFilter,
    showCompanyBadge,
    resolveCompanyId,
  } = useScopedData()

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<InventoryCategory | 'all'>('all')
  const [levelFilter, setLevelFilter] = useState<'all' | 'baixo' | 'critico'>('all')

  const [itemFormOpen, setItemFormOpen] = useState(false)
  const [movementOpen, setMovementOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [movementItem, setMovementItem] = useState<InventoryItem | null>(null)
  const [movementDefaultType, setMovementDefaultType] = useState<StockMovementType>('saida')
  const [historyItemId, setHistoryItemId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [page, setPage] = useState(1)

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const stats = useMemo(() => getInventoryStats(scoped.inventoryItems), [scoped.inventoryItems])

  const filteredItems = useMemo(() => {
    return scoped.inventoryItems.filter((item) => {
      if (search) {
        const q = search.toLowerCase()
        if (
          !item.name.toLowerCase().includes(q) &&
          !item.location?.toLowerCase().includes(q) &&
          !item.notes?.toLowerCase().includes(q)
        ) {
          return false
        }
      }
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
      if (levelFilter !== 'all') {
        const level = getStockLevel(item)
        if (levelFilter === 'baixo' && level === 'ok') return false
        if (levelFilter === 'critico' && level !== 'critico') return false
      }
      return true
    })
  }, [scoped.inventoryItems, search, categoryFilter, levelFilter])

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / 20))
  const paginatedItems = useMemo(
    () => filteredItems.slice((page - 1) * 20, page * 20),
    [filteredItems, page],
  )

  const selectAllChecked = paginatedItems.length > 0 && paginatedItems.every((i) => selectedIds.has(i.id))
  const someSelected = paginatedItems.some((i) => selectedIds.has(i.id))

  const toggleSelectAll = () => {
    if (selectAllChecked) setSelectedIds(new Set())
    else setSelectedIds(new Set(paginatedItems.map((i) => i.id)))
  }

  const clearSelection = () => setSelectedIds(new Set())

  const prevFilterKey = useMemo(() => JSON.stringify({ search, categoryFilter, levelFilter }), [search, categoryFilter, levelFilter])
  useMemo(() => { setPage(1) }, [prevFilterKey])

  const recentMovements = useMemo(
    () =>
      [...scoped.stockMovements]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 50),
    [scoped.stockMovements],
  )

  const historyMovements = useMemo(() => {
    if (!historyItemId) return []
    return getMovementsForItem(scoped.stockMovements, historyItemId)
  }, [scoped.stockMovements, historyItemId])

  const getItemName = (id: string) =>
    scoped.inventoryItems.find((i) => i.id === id)?.name ?? 'Item removido'

  const handleSaveItem = (item: InventoryItem) => {
    const saved = { ...item, companyId: resolveCompanyId(item.companyId) }
    const isEdit = data.inventoryItems.some((i) => i.id === saved.id)
    setData((prev) => ({
      ...prev,
      inventoryItems: isEdit
        ? prev.inventoryItems.map((i) => (i.id === saved.id ? saved : i))
        : [...prev.inventoryItems, saved],
    }))
    notifySuccess(isEdit ? 'Item atualizado' : 'Item adicionado ao estoque')
  }

  const handleImportItems = (rows: Record<string, string>[], mode: 'replace' | 'append') => {
    const items: InventoryItem[] = rows.map((r) => ({
      id: generateId(),
      companyId: resolveCompanyId(),
      name: r.nome || r.name || '',
      category: (r.categoria || r.category || 'outros') as InventoryCategory,
      currentQuantity: Number(r.quantidade || r.currentQuantity || 0),
      minimumQuantity: Number(r.minimo || r.minimumQuantity || 0),
      unit: r.unidade || r.unit || 'un',
      location: r.local || r.location || undefined,
      notes: r.observacoes || r.notes || undefined,
      createdAt: todayISO(),
    }))
    setData((prev) => ({
      ...prev,
      inventoryItems: mode === 'replace' ? items : [...prev.inventoryItems, ...items],
    }))
    notifySuccess(`${items.length} item(ns) importado(s)`)
  }

  const handleDeleteItem = (id: string) => {
    setDeleteTarget(id)
  }

  const confirmDeleteItem = (id: string) => {
    const deletedItem = data.inventoryItems.find((i) => i.id === id)
    const deletedMovements = data.stockMovements.filter((m) => m.itemId === id)
    if (!deletedItem) return
    setData((prev) => ({
      ...prev,
      inventoryItems: prev.inventoryItems.filter((i) => i.id !== id),
      stockMovements: prev.stockMovements.filter((m) => m.itemId !== id),
    }))
    toast('Item excluído', {
      description: deletedItem.name,
      action: {
        label: 'Desfazer',
        onClick: () => {
          setData((prev) => ({
            ...prev,
            inventoryItems: [...prev.inventoryItems, deletedItem],
            stockMovements: [...prev.stockMovements, ...deletedMovements],
          }))
        },
      },
    })
  }

  const handleMovement = (
    type: StockMovementType,
    quantity: number,
    reason: string,
    date: string,
  ) => {
    if (!movementItem) return
    const { item, movement } = applyMovement(movementItem, type, quantity, reason || undefined, date)
    setData((prev) => ({
      ...prev,
      inventoryItems: prev.inventoryItems.map((i) => (i.id === item.id ? item : i)),
      stockMovements: [movement, ...prev.stockMovements],
    }))
    notifySuccess('Movimentação registrada', `${item.name}: ${item.currentQuantity} ${item.unit}`)
  }

  const handleCreatePurchaseNeed = (item: InventoryItem) => {
    const existing = scoped.purchaseNeeds.find(
      (p) =>
        p.productName.toLowerCase() === item.name.toLowerCase() &&
        p.status !== 'entregue' &&
        p.status !== 'comprado',
    )
    if (existing) {
      notifyInfo('Já existe uma necessidade de compra aberta para este item')
      return
    }
    const need = createPurchaseNeedFromItem(item)
    setData((prev) => ({
      ...prev,
      purchaseNeeds: [...prev.purchaseNeeds, need],
    }))
    notifySuccess(
      'Necessidade de compra criada',
      `${need.quantity} ${need.unit} — veja em Compras e Fornecedores`,
    )
  }

  const handleBatchDelete = () => {
    const deletedItems = data.inventoryItems.filter((i) => selectedIds.has(i.id))
    const deletedMovements = data.stockMovements.filter((m) => selectedIds.has(m.itemId))
    if (deletedItems.length === 0) return
    setData((prev) => ({
      ...prev,
      inventoryItems: prev.inventoryItems.filter((i) => !selectedIds.has(i.id)),
      stockMovements: prev.stockMovements.filter((m) => !selectedIds.has(m.itemId)),
    }))
    toast(`${deletedItems.length} item(ns) excluído(s)`, {
      action: {
        label: 'Desfazer',
        onClick: () => {
          setData((prev) => ({
            ...prev,
            inventoryItems: [...prev.inventoryItems, ...deletedItems],
            stockMovements: [...prev.stockMovements, ...deletedMovements],
          }))
        },
      },
    })
    clearSelection()
  }

  const handleBatchExport = () => {
    exportInventoryExcel(
      {
        ...data,
        inventoryItems: data.inventoryItems.filter((i) => selectedIds.has(i.id)),
        stockMovements: [],
      },
      companyFilter,
    )
    clearSelection()
  }

  const openMovement = (item: InventoryItem, type: StockMovementType) => {
    setMovementItem(item)
    setMovementDefaultType(type)
    setMovementOpen(true)
  }

  const stockBarWidth = (item: InventoryItem) => {
    if (item.minimumQuantity <= 0) return 100
    const pct = Math.min(100, (item.currentQuantity / (item.minimumQuantity * 2)) * 100)
    return Math.max(pct, item.currentQuantity > 0 ? 8 : 0)
  }

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={() => setDeleteTarget(null)}
        title="Excluir item"
        description="Excluir este item do estoque? O histórico de movimentações também será removido."
        confirmLabel="Excluir"
        onConfirm={() => { if (deleteTarget) confirmDeleteItem(deleteTarget) }}
      />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Controle de Estoque</h2>
          <p className="text-muted-foreground">
            Insumos básicos — higiene, limpeza, copa e escritório
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => exportInventoryExcel(data, companyFilter)}>
            <Download className="mr-2 h-4 w-4" />
            Exportar Excel
          </Button>
          <Button variant="outline" onClick={() => exportInventoryPDF(data, companyFilter)}>
            <Download className="mr-2 h-4 w-4" />
            Exportar PDF
          </Button>
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Importar
          </Button>
          <Button
            onClick={() => {
              setEditingItem(null)
              setItemFormOpen(true)
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Novo item
          </Button>
        </div>
      </div>

      {/* Alert banner */}
      {stats.lowCount > 0 && (
        <div
          className={cn(
            'rounded-lg border p-4',
            stats.criticalCount > 0
              ? 'border-destructive/30 bg-destructive/5'
              : 'border-warning/30 bg-warning/10',
          )}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={cn(
                'mt-0.5 h-5 w-5',
                stats.criticalCount > 0 ? 'text-destructive' : 'text-warning',
              )}
            />
            <div>
              <p className="font-medium">
                {stats.criticalCount > 0
                  ? `${stats.criticalCount} item(ns) em estoque crítico`
                  : `${stats.lowCount} item(ns) com estoque baixo`}
              </p>
              <p className="text-sm text-muted-foreground">
                Revise os itens destacados e gere necessidades de compra quando necessário.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total de itens</CardDescription>
            <CardTitle className="text-2xl">{stats.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-l-4 border-l-success">
          <CardHeader className="pb-2">
            <CardDescription>Estoque normal</CardDescription>
            <CardTitle className="text-2xl text-success">{stats.okCount}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-l-4 border-l-warning">
          <CardHeader className="pb-2">
            <CardDescription>Estoque baixo</CardDescription>
            <CardTitle className="text-2xl text-warning">
              {stats.lowCount - stats.criticalCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-l-4 border-l-destructive">
          <CardHeader className="pb-2">
            <CardDescription>Crítico / zerado</CardDescription>
            <CardTitle className="text-2xl text-destructive">{stats.criticalCount}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Tabs defaultValue="items">
        <TabsList>
          <TabsTrigger value="items">
            <Package className="mr-2 h-4 w-4" />
            Itens
          </TabsTrigger>
          <TabsTrigger value="movements">
            <History className="mr-2 h-4 w-4" />
            Movimentações
          </TabsTrigger>
        </TabsList>

        <TabsContent value="items" className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar produto ou local..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select
              value={categoryFilter}
              onValueChange={(v) => setCategoryFilter(v as InventoryCategory | 'all')}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Categoria" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                {(Object.keys(INVENTORY_CATEGORY_LABELS) as InventoryCategory[]).map((c) => (
                  <SelectItem key={c} value={c}>
                    {INVENTORY_CATEGORY_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={levelFilter}
              onValueChange={(v) => setLevelFilter(v as typeof levelFilter)}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Nível" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os níveis</SelectItem>
                <SelectItem value="baixo">Baixo ou crítico</SelectItem>
                <SelectItem value="critico">Somente crítico</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Checkbox
                id="select-all-items"
                checked={selectAllChecked ? true : someSelected ? 'indeterminate' : false}
                onCheckedChange={toggleSelectAll}
              />
              <label htmlFor="select-all-items" className="text-sm text-muted-foreground cursor-pointer select-none">
                Selecionar página
              </label>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {paginatedItems.map((item) => {
              const level = getStockLevel(item)
              const barWidth = stockBarWidth(item)
              return (
                <Card
                  key={item.id}
                  className={cn(
                    selectedIds.has(item.id) && 'ring-2 ring-primary/50',
                    level === 'critico' && 'border-destructive/40 bg-destructive/5',
                    level === 'baixo' && 'border-warning/40',
                  )}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <CardTitle className="truncate text-base">{item.name}</CardTitle>
                        <CardDescription className="flex flex-wrap items-center gap-1 pt-1">
                          {showCompanyBadge && <CompanyBadge companyId={item.companyId} />}
                          <Badge variant="secondary" className="text-[10px]">
                            {INVENTORY_CATEGORY_LABELS[item.category]}
                          </Badge>
                          {item.location && (
                            <span className="text-xs">{item.location}</span>
                          )}
                        </CardDescription>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={selectedIds.has(item.id)}
                          onCheckedChange={() => toggleSelect(item.id)}
                          aria-label={`Selecionar ${item.name}`}
                        />
                        <Badge variant={stockLevelVariant[level]} className="shrink-0">
                          {STOCK_LEVEL_LABELS[level]}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div>
                      <div className="mb-1 flex justify-between text-sm">
                        <span>
                          <span className="text-2xl font-bold">{item.currentQuantity}</span>
                          <span className="text-muted-foreground"> / mín. {item.minimumQuantity}</span>
                          <span className="ml-1 text-muted-foreground">{item.unit}</span>
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all',
                            level === 'ok' && 'bg-success',
                            level === 'baixo' && 'bg-warning',
                            level === 'critico' && 'bg-destructive',
                          )}
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>

                    {item.notes && (
                      <p className="text-xs text-muted-foreground">{item.notes}</p>
                    )}

                    <div className="flex flex-wrap gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8"
                        onClick={() => openMovement(item, 'entrada')}
                      >
                        <ArrowUpCircle className="mr-1 h-3.5 w-3.5 text-success" />
                        Entrada
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8"
                        onClick={() => openMovement(item, 'saida')}
                      >
                        <ArrowDownCircle className="mr-1 h-3.5 w-3.5 text-destructive" />
                        Saída
                      </Button>
                      {level !== 'ok' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8"
                          onClick={() => handleCreatePurchaseNeed(item)}
                        >
                          <ShoppingCart className="mr-1 h-3.5 w-3.5" />
                          Comprar ({getSuggestedReorderQuantity(item)})
                        </Button>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-border pt-2">
                      <button
                        type="button"
                        className="text-xs text-primary hover:underline"
                        onClick={() =>
                          setHistoryItemId(historyItemId === item.id ? null : item.id)
                        }
                      >
                        {getMovementsForItem(scoped.stockMovements, item.id).length} movimentação(ões)
                      </button>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => {
                            setEditingItem(item)
                            setItemFormOpen(true)
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() => handleDeleteItem(item.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    {historyItemId === item.id && historyMovements.length > 0 && (
                      <ul className="max-h-32 space-y-1 overflow-y-auto rounded-md border border-border bg-muted/30 p-2 text-xs">
                        {historyMovements.slice(0, 8).map((m) => (
                          <li key={m.id} className="flex justify-between gap-2">
                            <span>
                              {movementTypeLabel[m.type]}: {m.quantity} → {m.newQuantity}
                            </span>
                            <span className="text-muted-foreground">{formatDate(m.date)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <BatchActionsBar
            selectedCount={selectedIds.size}
            onClear={clearSelection}
            actions={[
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

          {filteredItems.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Nenhum item encontrado
              </CardContent>
            </Card>
          )}
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </TabsContent>

        <TabsContent value="movements">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Histórico de movimentações</CardTitle>
              <CardDescription>Entradas, saídas e ajustes registrados</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/50">
                      <th className="px-4 py-3 text-left font-medium">Data</th>
                      {showCompanyBadge && (
                        <th className="px-4 py-3 text-left font-medium">Empresa</th>
                      )}
                      <th className="px-4 py-3 text-left font-medium">Item</th>
                      <th className="px-4 py-3 text-left font-medium">Tipo</th>
                      <th className="px-4 py-3 text-right font-medium">Qtd.</th>
                      <th className="px-4 py-3 text-right font-medium">Saldo</th>
                      <th className="px-4 py-3 text-left font-medium">Motivo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentMovements.map((m) => (
                      <tr key={m.id} className="border-b border-border/50 hover:bg-muted/30">
                        <td className="whitespace-nowrap px-4 py-3">{formatDate(m.date)}</td>
                        {showCompanyBadge && (
                          <td className="px-4 py-3">
                            <CompanyBadge companyId={m.companyId} />
                          </td>
                        )}
                        <td className="px-4 py-3 font-medium">{getItemName(m.itemId)}</td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              m.type === 'entrada'
                                ? 'success'
                                : m.type === 'saida'
                                  ? 'destructive'
                                  : 'secondary'
                            }
                          >
                            {movementTypeLabel[m.type]}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">{m.quantity}</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">
                          {m.previousQuantity} → {m.newQuantity}
                        </td>
                        <td className="max-w-[200px] truncate px-4 py-3 text-muted-foreground">
                          {m.reason ?? '-'}
                        </td>
                      </tr>
                    ))}
                    {recentMovements.length === 0 && (
                      <tr>
                        <td colSpan={showCompanyBadge ? 7 : 6} className="px-4 py-12 text-center text-muted-foreground">
                          Nenhuma movimentação registrada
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

      <InventoryItemFormDialog
        open={itemFormOpen}
        onOpenChange={setItemFormOpen}
        item={editingItem}
        showCompanyField={showCompanyBadge}
        onSave={handleSaveItem}
      />

      <StockMovementDialog
        open={movementOpen}
        onOpenChange={setMovementOpen}
        item={movementItem}
        defaultType={movementDefaultType}
        onConfirm={handleMovement}
      />

      <SimpleExcelImport
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Itens de Estoque"
        columns={[
          { key: 'name', label: 'Nome', required: true },
          { key: 'category', label: 'Categoria' },
          { key: 'currentQuantity', label: 'Quantidade' },
          { key: 'minimumQuantity', label: 'Mínimo' },
          { key: 'unit', label: 'Unidade' },
          { key: 'location', label: 'Local' },
          { key: 'notes', label: 'Observações' },
        ]}
        onImport={handleImportItems}
      />
    </div>
  )
}
