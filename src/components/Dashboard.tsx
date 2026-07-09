import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Package,
  Settings2,
  ShoppingCart,
  Stethoscope,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  Warehouse,
  X,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useData } from '@/context/DataContext'
import { filterAppDataByCompany } from '@/services/companyService'
import { getDashboardStats } from '@/services/dataService'
import { getStockLevel } from '@/services/inventoryService'
import {
  loadWidgetConfig,
  saveWidgetConfig,
  type DashboardWidget,
  type DashboardWidgetId,
} from '@/services/dashboardService'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatCurrency, formatDate, formatShortDate } from '@/utils/formatters'
import { getOverdueDays, daysAgo, todayISO } from '@/utils/dateUtils'
import { exportDashboardPDF } from '@/services/pdfService'
import { cn } from '@/lib/utils'
import { useNavigate } from '@/context/NavigationContext'
import { parseISO, eachDayOfInterval, format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

const PIE_COLORS = ['#22c55e', '#ef4444', '#eab308', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6']

interface StatCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: ReactNode
  variant?: 'default' | 'danger' | 'warning' | 'success'
  items?: { label: string; value: string; alert?: 'danger' | 'warning' }[]
  onClick?: () => void
}

function StatCard({ title, value, subtitle, icon, variant = 'default', items, onClick }: StatCardProps) {
  const borderColors = {
    default: 'border-l-primary',
    danger: 'border-l-destructive',
    warning: 'border-l-warning',
    success: 'border-l-success',
  }

  return (
    <Card className={cn('border-l-4', borderColors[variant], onClick && 'cursor-pointer')} onClick={onClick}>
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <CardDescription className="flex items-center gap-2">
            {title}
            {variant === 'danger' && Number(value) > 0 && (
              <span className="inline-block h-2 w-2 rounded-full bg-destructive animate-pulse" />
            )}
          </CardDescription>
          <CardTitle className="mt-1 text-2xl">{value}</CardTitle>
          {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <div className="rounded-lg bg-muted p-2 text-muted-foreground">{icon}</div>
      </CardHeader>
      {items && items.length > 0 && (
        <CardContent>
          <ul className="space-y-2">
            {items.slice(0, 3).map((item) => (
              <li key={item.label} className="flex items-center justify-between text-sm">
                <span className="truncate text-muted-foreground">{item.label}</span>
                <Badge
                  variant={item.alert === 'danger' ? 'destructive' : item.alert === 'warning' ? 'warning' : 'secondary'}
                  className="ml-2 shrink-0"
                >
                  {item.value}
                </Badge>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  )
}

function WidgetToggle({
  widgets,
  onChange,
}: {
  widgets: DashboardWidget[]
  onChange: (w: DashboardWidget[]) => void
}) {
  return (
    <div className="space-y-3">
      {widgets.map((w) => (
        <div key={w.id} className="flex items-center gap-3">
          <Checkbox
            id={w.id}
            checked={w.visible}
            onCheckedChange={(checked) =>
              onChange(widgets.map((x) => (x.id === w.id ? { ...x, visible: !!checked } : x)))
            }
          />
          <Label htmlFor={w.id} className="cursor-pointer text-sm font-normal">
            {w.label}
          </Label>
        </div>
      ))}
    </div>
  )
}

export function Dashboard() {
  const { scoped, companyFilter, data, getCompanyName, getCompanyColor } = useData()
  const navigate = useNavigate()
  const stats = useMemo(() => getDashboardStats(scoped), [scoped])
  const [widgets, setWidgets] = useState<DashboardWidget[]>(() => loadWidgetConfig())
  const [configOpen, setConfigOpen] = useState(false)
  const [showOverdueBanner, setShowOverdueBanner] = useState(true)
  const [showStockBanner, setShowStockBanner] = useState(true)

  useEffect(() => {
    saveWidgetConfig(widgets)
  }, [widgets])

  const isVisible = useCallback(
    (id: DashboardWidgetId) => widgets.find((w) => w.id === id)?.visible ?? true,
    [widgets],
  )

  const companySummaries = useMemo(() => {
    if (companyFilter !== 'all') return []
    return data.companies
      .filter((c) => c.active)
      .map((company) => {
        const companyData = filterAppDataByCompany(data, company.id)
        const companyStats = getDashboardStats(companyData)
        return { company, balance: companyStats.balance }
      })
  }, [data, companyFilter])

  const cashFlowData = useMemo(() => {
    const start = daysAgo(29)
    const end = todayISO()
    const days = eachDayOfInterval({ start: parseISO(start), end: parseISO(end) })

    let cumulativeReal = 0
    let cumulativeProjected = 0

    return days.map((day) => {
      const dayStr = format(day, 'yyyy-MM-dd')
      const entradas = scoped.transactions
        .filter(
          (t) =>
            t.type === 'receber' &&
            (t.paymentDate === dayStr || (t.status === 'pago' && t.paymentDate === dayStr)),
        )
        .reduce((sum, t) => sum + t.value, 0)

      const saidas = scoped.transactions
        .filter(
          (t) =>
            t.type === 'pagar' &&
            (t.paymentDate === dayStr || (t.status === 'pago' && t.paymentDate === dayStr)),
        )
        .reduce((sum, t) => sum + t.value, 0)

      const projEntradas = scoped.transactions
        .filter((t) => t.type === 'receber' && t.status === 'pendente' && t.dueDate === dayStr)
        .reduce((sum, t) => sum + t.value, 0)

      const projSaidas = scoped.transactions
        .filter((t) => t.type === 'pagar' && t.status === 'pendente' && t.dueDate === dayStr)
        .reduce((sum, t) => sum + t.value, 0)

      cumulativeReal += entradas - saidas
      cumulativeProjected += projEntradas - projSaidas

      return {
        date: format(day, 'dd/MM', { locale: ptBR }),
        entradas: entradas + projEntradas,
        saidas: saidas + projSaidas,
        saldo: entradas + projEntradas - (saidas + projSaidas),
        saldoProjetado: cumulativeReal + cumulativeProjected,
      }
    })
  }, [scoped.transactions])

  const upcomingExams = useMemo(
    () =>
      scoped.exams
        .filter((e) => e.status === 'agendado')
        .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
        .slice(0, 5),
    [scoped.exams],
  )

  const categoryData = useMemo(() => {
    const map = new Map<string, { name: string; value: number; color: string }>()
    scoped.transactions
      .filter((t) => t.status === 'pendente')
      .forEach((t) => {
        const key = t.type === 'pagar' ? 'A Pagar' : 'A Receber'
        const existing = map.get(key) ?? { name: key, value: 0, color: key === 'A Pagar' ? '#ef4444' : '#22c55e' }
        existing.value += t.value
        map.set(key, existing)
      })
    const topSuppliers = [...scoped.transactions
      .filter((t) => t.status === 'pendente')
      .reduce((m, t) => {
        const existing = m.get(t.supplierOrClient) ?? 0
        m.set(t.supplierOrClient, existing + t.value)
        return m
      }, new Map<string, number>())
    ]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
    topSuppliers.forEach(([name, value], i) => {
      const key = `supplier:${name}`
      if (!map.has(key)) {
        map.set(key, { name, value, color: PIE_COLORS[(i + 2) % PIE_COLORS.length] })
      }
    })
    return [...map.values()]
  }, [scoped.transactions])

  const topPendingExpenses = useMemo(() =>
    scoped.transactions
      .filter((t) => t.type === 'pagar' && t.status === 'pendente')
      .sort((a, b) => b.value - a.value)
      .slice(0, 5),
    [scoped.transactions],
  )

  const moduleStats = useMemo(() => ({
    employees: scoped.employees.filter((e) => e.status === 'ativo').length,
    inventoryItems: scoped.inventoryItems.length,
    purchaseNeeds: scoped.purchaseNeeds.filter((p) => p.status !== 'entregue').length,
    exams: scoped.exams.filter((e) => e.status === 'agendado').length,
  }), [scoped])

  const monthlyComparisonData = useMemo(() => {
    const now = new Date()
    const currMonth = now.getMonth()
    const currYear = now.getFullYear()
    const prevMonth = currMonth === 0 ? 11 : currMonth - 1
    const prevYear = currMonth === 0 ? currYear - 1 : currYear

    const calc = (month: number, year: number) => {
      const tx = scoped.transactions.filter((t) => {
        const d = parseISO(t.dueDate)
        return d.getMonth() === month && d.getFullYear() === year && t.status === 'pendente'
      })
      return {
        receita: tx.filter((t) => t.type === 'receber').reduce((s, t) => s + t.value, 0),
        despesa: tx.filter((t) => t.type === 'pagar').reduce((s, t) => s + t.value, 0),
      }
    }

    const curr = calc(currMonth, currYear)
    const prev = calc(prevMonth, prevYear)
    const lastYear = calc(currMonth, currYear - 1)

    const months = [
      { label: format(new Date(currYear, currMonth), 'MMMM/yyyy', { locale: ptBR }), ...curr },
      { label: format(new Date(prevYear, prevMonth), 'MMMM/yyyy', { locale: ptBR }), ...prev },
      { label: format(new Date(currYear - 1, currMonth), 'MMMM/yyyy', { locale: ptBR }), ...lastYear },
    ]

    return months
  }, [scoped.transactions])

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Dashboard</h2>
          <p className="text-muted-foreground">
            Visão consolidada de finanças, compras, estoque e RH
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={() => setConfigOpen(true)} title="Personalizar widgets">
            <Settings2 className="h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={() => exportDashboardPDF(data, companyFilter)}>
            Exportar PDF
          </Button>
        </div>
      </div>

      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Personalizar Dashboard</DialogTitle>
            <DialogDescription>Selecione quais widgets exibir</DialogDescription>
          </DialogHeader>
          <WidgetToggle
            widgets={widgets}
            onChange={setWidgets}
          />
          <DialogFooter>
            <Button onClick={() => setConfigOpen(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Alert banners */}
      {showOverdueBanner && (stats.overduePayablesToday.length > 0 ||
        stats.overdueReceivablesToday.length > 0) && (
        <div className="group relative rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <button
            onClick={() => setShowOverdueBanner(false)}
            className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/20 hover:text-destructive group-hover:opacity-100"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex cursor-pointer items-start gap-3" onClick={() => navigate('finance')}>
            <AlertCircle className="mt-0.5 h-5 w-5 text-destructive shrink-0" />
            <div>
              <p className="font-medium text-destructive">Atenção: contas vencidas</p>
              <p className="text-sm text-muted-foreground">
                {stats.overduePayablesToday.length} pagamento(s) e{' '}
                {stats.overdueReceivablesToday.length} recebimento(s) em atraso.
              </p>
            </div>
          </div>
        </div>
      )}

      {showStockBanner && stats.lowStockItems.length > 0 && (
        <div className="group relative rounded-lg border border-warning/40 bg-warning/10 p-4">
          <button
            onClick={() => setShowStockBanner(false)}
            className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground opacity-0 transition-opacity hover:bg-warning/20 hover:text-warning group-hover:opacity-100"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex cursor-pointer items-start gap-3" onClick={() => navigate('inventory')}>
            <Warehouse className="mt-0.5 h-5 w-5 text-warning shrink-0" />
            <div>
              <p className="font-medium">Estoque de insumos requer atenção</p>
              <p className="text-sm text-muted-foreground">
                {stats.criticalStockItems.length > 0 &&
                  `${stats.criticalStockItems.length} item(ns) crítico(s). `}
                {stats.lowStockItems.length} item(ns) abaixo do mínimo.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Module summary row */}
      {isVisible('module-summary') && (
        <div className="rounded-xl bg-secondary/10 p-5">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Resumo dos módulos</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="cursor-pointer" onClick={() => navigate('rh-benefits')}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription>Colaboradores ativos</CardDescription>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardTitle className="px-6 pb-4 text-2xl">{moduleStats.employees}</CardTitle>
          </Card>
          <Card className="cursor-pointer" onClick={() => navigate('inventory')}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription>Itens em estoque</CardDescription>
              <Warehouse className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardTitle className="px-6 pb-4 text-2xl">{moduleStats.inventoryItems}</CardTitle>
          </Card>
          <Card className="cursor-pointer" onClick={() => navigate('purchases')}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription>Compras abertas</CardDescription>
              <ShoppingCart className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardTitle className="px-6 pb-4 text-2xl">{moduleStats.purchaseNeeds}</CardTitle>
          </Card>
          <Card className="cursor-pointer" onClick={() => navigate('rh-exams')}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription>Exames agendados</CardDescription>
              <Stethoscope className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardTitle className="px-6 pb-4 text-2xl">{moduleStats.exams}</CardTitle>
          </Card>
        </div>
      </div>
      )}

      {/* Main widgets grid */}
      {(isVisible('overdue-payments') ||
        isVisible('overdue-receivables') ||
        isVisible('deliveries-today') ||
        isVisible('exams-today') ||
        isVisible('low-stock')) && (
        <div className="rounded-xl bg-secondary/10 p-5">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Alertas e pendências</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {isVisible('overdue-payments') && (
            <StatCard
              title="Pagamentos vencidos"
              value={stats.overduePayablesToday.length}
              subtitle={`${stats.payablesNext7.length} nos próximos 7 dias`}
              icon={<ArrowUpRight className="h-5 w-5 text-destructive" />}
              variant={stats.overduePayablesToday.length > 0 ? 'danger' : 'default'}
              onClick={() => navigate('finance')}
              items={stats.overduePayablesToday.map((t) => ({
                label: t.description,
                value: formatCurrency(t.value),
                alert: 'danger' as const,
              }))}
            />
          )}

          {isVisible('overdue-receivables') && (
            <StatCard
              title="Recebimentos vencidos"
              value={stats.overdueReceivablesToday.length}
              subtitle={`${stats.receivablesNext7.length} nos próximos 7 dias`}
              icon={<ArrowDownLeft className="h-5 w-5 text-warning" />}
              variant={stats.overdueReceivablesToday.length > 0 ? 'warning' : 'default'}
              onClick={() => navigate('finance')}
              items={stats.overdueReceivablesToday.map((t) => ({
                label: t.description,
                value: formatCurrency(t.value),
                alert: 'warning' as const,
              }))}
            />
          )}

          {isVisible('deliveries-today') && (
            <StatCard
              title="Entregas hoje"
              value={stats.deliveriesToday.length}
              subtitle="Compras programadas"
              icon={<Package className="h-5 w-5 text-primary" />}
              variant={stats.deliveriesToday.length > 0 ? 'warning' : 'default'}
              onClick={() => navigate('purchases')}
              items={stats.deliveriesToday.map((q) => {
                const product = scoped.purchaseNeeds.find((p) => p.id === q.productId)
                return {
                  label: product?.productName ?? q.supplier,
                  value: q.supplier,
                  alert: 'warning' as const,
                }
              })}
            />
          )}

          {isVisible('exams-today') && (
            <StatCard
              title="Exames hoje"
              value={stats.examsToday.length}
              subtitle="Ocupacionais agendados"
              icon={<Stethoscope className="h-5 w-5 text-primary" />}
              variant={stats.examsToday.length > 0 ? 'warning' : 'default'}
              onClick={() => navigate('rh-exams')}
              items={stats.examsToday.map((e) => {
                const emp = scoped.employees.find((emp) => emp.id === e.employeeId)
                return {
                  label: emp?.name ?? 'Colaborador',
                  value: e.examType,
                  alert: 'warning' as const,
                }
              })}
            />
          )}

          {isVisible('low-stock') && (
            <StatCard
              title="Estoque baixo"
              value={stats.lowStockItems.length}
              subtitle={
                stats.criticalStockItems.length > 0
                  ? `${stats.criticalStockItems.length} crítico(s)`
                  : 'Insumos básicos'
              }
              icon={<Warehouse className="h-5 w-5 text-warning" />}
              variant={stats.criticalStockItems.length > 0 ? 'danger' : stats.lowStockItems.length > 0 ? 'warning' : 'default'}
              onClick={() => navigate('inventory')}
              items={stats.lowStockItems.map((item) => ({
                label: item.name,
                value: `${item.currentQuantity}/${item.minimumQuantity} ${item.unit}`,
                alert: getStockLevel(item) === 'critico' ? ('danger' as const) : ('warning' as const),
              }))}
            />
          )}
        </div>
      </div>
      )}

      {/* Per-company balance */}
      {isVisible('company-balance') && companySummaries.length > 1 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {companySummaries.map(({ company, balance }) => (
            <Card
              key={company.id}
              className="border-l-4"
              style={{ borderLeftColor: getCompanyColor(company.id) }}
            >
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: getCompanyColor(company.id) }}
                  />
                  {getCompanyName(company.id)}
                </CardDescription>
                <CardTitle
                  className={cn(
                    'text-xl',
                    balance >= 0 ? 'text-success' : 'text-destructive',
                  )}
                >
                  {formatCurrency(balance)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">Saldo projetado</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Financial summary + chart */}
      {(isVisible('financial-balance') || isVisible('cashflow-chart')) && (
        <div className="grid gap-4 lg:grid-cols-3">
          {isVisible('financial-balance') && (
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-primary" />
                  Saldo Financeiro
                </CardTitle>
                <CardDescription>Resumo de contas pendentes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-lg bg-success/10 p-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-success" />
                    <span className="text-sm">A receber</span>
                  </div>
                  <span className="font-semibold text-success">{formatCurrency(stats.totalReceivable)}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-destructive/10 p-3">
                  <div className="flex items-center gap-2">
                    <TrendingDown className="h-4 w-4 text-destructive" />
                    <span className="text-sm">A pagar</span>
                  </div>
                  <span className="font-semibold text-destructive">{formatCurrency(stats.totalPayable)}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border p-3">
                  <span className="text-sm font-medium">Saldo projetado</span>
                  <span
                    className={cn(
                      'text-lg font-bold',
                      stats.balance >= 0 ? 'text-success' : 'text-destructive',
                    )}
                  >
                    {formatCurrency(stats.balance)}
                  </span>
                </div>
              </CardContent>
            </Card>
          )}

          {isVisible('cashflow-chart') && (
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Fluxo de Caixa</CardTitle>
                <CardDescription>Últimos 30 dias — entradas, saídas e saldo projetado</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[280px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={cashFlowData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorEntradas" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorSaidas" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorProjetado" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} className="text-muted-foreground" />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                        className="text-muted-foreground"
                      />
                      <Tooltip
                        formatter={(value) => formatCurrency(Number(value ?? 0))}
                        contentStyle={{
                          backgroundColor: 'var(--color-card)',
                          border: '1px solid var(--color-border)',
                          borderRadius: '8px',
                        }}
                      />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="entradas"
                        name="Entradas"
                        stroke="#22c55e"
                        fill="url(#colorEntradas)"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="saidas"
                        name="Saídas"
                        stroke="#ef4444"
                        fill="url(#colorSaidas)"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="saldoProjetado"
                        name="Saldo Projetado"
                        stroke="#3b82f6"
                        fill="url(#colorProjetado)"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {isVisible('monthly-comparison') && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Comparativo Mensal
            </CardTitle>
            <CardDescription>Receitas vs despesas pendentes por mês</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {monthlyComparisonData.map((m) => {
                const maxVal = Math.max(m.receita, m.despesa, 1)
                return (
                  <div key={m.label}>
                    <p className="mb-2 text-sm font-medium capitalize">{m.label}</p>
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        <span className="w-16 shrink-0 text-xs text-muted-foreground">Receita</span>
                        <div className="flex h-5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-success transition-all"
                            style={{ width: `${(m.receita / maxVal) * 100}%` }}
                          />
                        </div>
                        <span className="w-24 shrink-0 text-right text-xs font-medium text-success">
                          {formatCurrency(m.receita)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="w-16 shrink-0 text-xs text-muted-foreground">Despesa</span>
                        <div className="flex h-5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-destructive transition-all"
                            style={{ width: `${(m.despesa / maxVal) * 100}%` }}
                          />
                        </div>
                        <span className="w-24 shrink-0 text-right text-xs font-medium text-destructive">
                          {formatCurrency(m.despesa)}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Charts + Top expenses */}
      {(isVisible('pie-chart') || isVisible('top-expenses') || isVisible('supplier-summary')) && (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {isVisible('pie-chart') && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Distribuição Financeira</CardTitle>
                <CardDescription>Saldo a pagar vs a receber</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                      >
                        {categoryData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => formatCurrency(Number(value ?? 0))}
                        contentStyle={{
                          backgroundColor: 'var(--color-card)',
                          border: '1px solid var(--color-border)',
                          borderRadius: '8px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 space-y-1">
                  {categoryData.map((entry) => (
                    <div key={entry.name} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
                        {entry.name}
                      </span>
                      <span className="font-medium">{formatCurrency(entry.value)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {isVisible('top-expenses') && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Maiores Despesas Pendentes</CardTitle>
                <CardDescription>Top 5 contas a pagar</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {topPendingExpenses.map((t, i) => (
                    <div key={t.id} className="flex items-center justify-between border-b border-border/50 pb-2 last:border-0">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          <span className="mr-1.5 text-muted-foreground">#{i + 1}</span>
                          {t.description}
                        </p>
                        <p className="text-xs text-muted-foreground">{t.supplierOrClient}</p>
                      </div>
                      <div className="ml-3 text-right">
                        <p className="text-sm font-semibold text-destructive">{formatCurrency(t.value)}</p>
                        <Badge variant={getOverdueDays(t.dueDate, t.status) > 0 ? 'destructive' : 'warning'} className="text-[10px]">
                          {formatShortDate(t.dueDate)}
                        </Badge>
                      </div>
                    </div>
                  ))}
                  {topPendingExpenses.length === 0 && (
                    <p className="py-4 text-center text-sm text-muted-foreground">Nenhuma despesa pendente</p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {isVisible('supplier-summary') && (
            <Card className="xl:col-span-1">
              <CardHeader>
                <CardTitle className="text-base">Resumo por Fornecedor</CardTitle>
                <CardDescription>Top fornecedores por valor pendente</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {categoryData.filter((d) => d.name !== 'A Pagar' && d.name !== 'A Receber').slice(0, 6).map((entry) => (
                    <div key={entry.name} className="flex items-center justify-between text-sm">
                      <span className="truncate">{entry.name}</span>
                      <span className="ml-2 shrink-0 font-medium">{formatCurrency(entry.value)}</span>
                    </div>
                  ))}
                  {categoryData.filter((d) => d.name !== 'A Pagar' && d.name !== 'A Receber').length === 0 && (
                    <p className="py-4 text-center text-sm text-muted-foreground">Sem dados</p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Bottom sections */}
      {(isVisible('upcoming-due') || isVisible('upcoming-exams')) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {isVisible('upcoming-due') && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Próximos vencimentos (7 dias)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[...stats.payablesNext7, ...stats.receivablesNext7]
                    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                    .slice(0, 6)
                    .map((t) => {
                      const overdue = getOverdueDays(t.dueDate, t.status)
                      return (
                        <div
                          key={t.id}
                          className="flex cursor-pointer items-center justify-between rounded-lg border border-border p-3"
                          onClick={() => navigate('finance')}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{t.description}</p>
                            <p className="text-xs text-muted-foreground">{t.supplierOrClient}</p>
                          </div>
                          <div className="ml-3 text-right">
                            <p className="text-sm font-semibold">{formatCurrency(t.value)}</p>
                            <Badge
                              variant={
                                overdue > 0 ? 'destructive' : t.type === 'pagar' ? 'warning' : 'success'
                              }
                              className="mt-1"
                            >
                              {overdue > 0 ? `${overdue}d atraso` : formatDate(t.dueDate)}
                            </Badge>
                          </div>
                        </div>
                      )
                    })}
                  {stats.payablesNext7.length === 0 && stats.receivablesNext7.length === 0 && (
                    <p className="py-4 text-center text-sm text-muted-foreground">
                      Nenhum vencimento nos próximos 7 dias
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {isVisible('upcoming-exams') && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Stethoscope className="h-5 w-5" />
                  Próximos exames (30 dias)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {upcomingExams.map((exam) => {
                    const employee = scoped.employees.find((e) => e.id === exam.employeeId)
                    return (
                      <div
                        key={exam.id}
                        className="flex cursor-pointer items-center justify-between rounded-lg border border-border p-3"
                        onClick={() => navigate('rh-exams')}
                      >
                        <div>
                          <p className="text-sm font-medium">{employee?.name ?? 'Colaborador'}</p>
                          <p className="text-xs capitalize text-muted-foreground">{exam.examType}</p>
                        </div>
                        <div className="text-right">
                          <Badge variant="secondary">{formatShortDate(exam.scheduledDate)}</Badge>
                          <p className="mt-1 text-xs text-muted-foreground">{exam.clinic}</p>
                        </div>
                      </div>
                    )
                  })}
                  {upcomingExams.length === 0 && (
                    <p className="py-4 text-center text-sm text-muted-foreground">
                      Nenhum exame agendado
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
