import { useMemo, type ReactNode } from 'react'
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Package,
  ShoppingCart,
  Stethoscope,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  Warehouse,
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDate, formatShortDate } from '@/utils/formatters'
import { getOverdueDays, daysAgo, todayISO } from '@/utils/dateUtils'
import { exportDashboardPDF } from '@/services/pdfService'
import { cn } from '@/lib/utils'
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
}

function StatCard({ title, value, subtitle, icon, variant = 'default', items }: StatCardProps) {
  const borderColors = {
    default: 'border-l-primary',
    danger: 'border-l-destructive',
    warning: 'border-l-warning',
    success: 'border-l-success',
  }

  return (
    <Card className={cn('border-l-4', borderColors[variant])}>
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <CardDescription>{title}</CardDescription>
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

export function Dashboard() {
  const { scoped, companyFilter, data, getCompanyName, getCompanyColor } = useData()
  const stats = useMemo(() => getDashboardStats(scoped), [scoped])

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

      return {
        date: format(day, 'dd/MM', { locale: ptBR }),
        entradas: entradas + projEntradas,
        saidas: saidas + projSaidas,
        saldo: entradas + projEntradas - (saidas + projSaidas),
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

  const stockValue = useMemo(() => 0, [])

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Dashboard</h2>
          <p className="text-muted-foreground">
            Visão consolidada de finanças, compras, estoque e RH
          </p>
        </div>
        <Button variant="outline" onClick={() => exportDashboardPDF(data, companyFilter)}>
          Exportar PDF
        </Button>
      </div>

      {/* Alert banners */}
      {(stats.overduePayablesToday.length > 0 ||
        stats.overdueReceivablesToday.length > 0) && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 text-destructive" />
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

      {stats.lowStockItems.length > 0 && (
        <div className="rounded-lg border border-warning/40 bg-warning/10 p-4">
          <div className="flex items-start gap-3">
            <Warehouse className="mt-0.5 h-5 w-5 text-warning" />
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
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Colaboradores ativos</CardDescription>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardTitle className="px-6 pb-4 text-2xl">{moduleStats.employees}</CardTitle>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Itens em estoque</CardDescription>
            <Warehouse className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardTitle className="px-6 pb-4 text-2xl">
            {moduleStats.inventoryItems}
            {stockValue > 0 && (
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                ({formatCurrency(stockValue)})
              </span>
            )}
          </CardTitle>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Compras abertas</CardDescription>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardTitle className="px-6 pb-4 text-2xl">{moduleStats.purchaseNeeds}</CardTitle>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardDescription>Exames agendados</CardDescription>
            <Stethoscope className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardTitle className="px-6 pb-4 text-2xl">{moduleStats.exams}</CardTitle>
        </Card>
      </div>

      {/* Main widgets grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          title="Pagamentos vencidos"
          value={stats.overduePayablesToday.length}
          subtitle={`${stats.payablesNext7.length} nos próximos 7 dias`}
          icon={<ArrowUpRight className="h-5 w-5 text-destructive" />}
          variant={stats.overduePayablesToday.length > 0 ? 'danger' : 'default'}
          items={stats.overduePayablesToday.map((t) => ({
            label: t.description,
            value: formatCurrency(t.value),
            alert: 'danger' as const,
          }))}
        />

        <StatCard
          title="Recebimentos vencidos"
          value={stats.overdueReceivablesToday.length}
          subtitle={`${stats.receivablesNext7.length} nos próximos 7 dias`}
          icon={<ArrowDownLeft className="h-5 w-5 text-warning" />}
          variant={stats.overdueReceivablesToday.length > 0 ? 'warning' : 'default'}
          items={stats.overdueReceivablesToday.map((t) => ({
            label: t.description,
            value: formatCurrency(t.value),
            alert: 'warning' as const,
          }))}
        />

        <StatCard
          title="Entregas hoje"
          value={stats.deliveriesToday.length}
          subtitle="Compras programadas"
          icon={<Package className="h-5 w-5 text-primary" />}
          variant={stats.deliveriesToday.length > 0 ? 'warning' : 'default'}
          items={stats.deliveriesToday.map((q) => {
            const product = scoped.purchaseNeeds.find((p) => p.id === q.productId)
            return {
              label: product?.productName ?? q.supplier,
              value: q.supplier,
              alert: 'warning' as const,
            }
          })}
        />

        <StatCard
          title="Exames hoje"
          value={stats.examsToday.length}
          subtitle="Ocupacionais agendados"
          icon={<Stethoscope className="h-5 w-5 text-primary" />}
          variant={stats.examsToday.length > 0 ? 'warning' : 'default'}
          items={stats.examsToday.map((e) => {
            const emp = scoped.employees.find((emp) => emp.id === e.employeeId)
            return {
              label: emp?.name ?? 'Colaborador',
              value: e.examType,
              alert: 'warning' as const,
            }
          })}
        />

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
          items={stats.lowStockItems.map((item) => ({
            label: item.name,
            value: `${item.currentQuantity}/${item.minimumQuantity} ${item.unit}`,
            alert: getStockLevel(item) === 'critico' ? ('danger' as const) : ('warning' as const),
          }))}
        />
      </div>

      {/* Per-company balance cards when viewing all companies */}
      {companySummaries.length > 1 && (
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
      <div className="grid gap-4 lg:grid-cols-3">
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

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Fluxo de Caixa</CardTitle>
            <CardDescription>Últimos 30 dias — entradas, saídas e saldo</CardDescription>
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
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts + Top expenses */}
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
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
      </div>

      {/* Bottom sections */}
      <div className="grid gap-4 lg:grid-cols-2">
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
                      className="flex items-center justify-between rounded-lg border border-border p-3"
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
                    className="flex items-center justify-between rounded-lg border border-border p-3"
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
      </div>
    </div>
  )
}
