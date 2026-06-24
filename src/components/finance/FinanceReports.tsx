import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Transaction } from '@/types'
import {
  getCashFlowProjection,
  getMonthlySummaries,
  getTotalsBySupplier,
} from '@/services/financeService'
import { formatCurrency } from '@/utils/formatters'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'

interface FinanceReportsProps {
  transactions: Transaction[]
}

export function FinanceReports({ transactions }: FinanceReportsProps) {
  const monthly = useMemo(() => getMonthlySummaries(transactions), [transactions])
  const projection = useMemo(() => getCashFlowProjection(transactions), [transactions])
  const bySupplier = useMemo(() => getTotalsBySupplier(transactions), [transactions])

  return (
    <Card>
      <CardHeader>
        <CardTitle>Relatórios</CardTitle>
        <CardDescription>Resumos financeiros e projeções</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="monthly">
          <TabsList className="flex h-auto flex-wrap gap-1">
            <TabsTrigger value="monthly">Resumo mensal</TabsTrigger>
            <TabsTrigger value="projection">Fluxo projetado (30d)</TabsTrigger>
            <TabsTrigger value="suppliers">Por fornecedor/cliente</TabsTrigger>
          </TabsList>

          <TabsContent value="monthly">
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    dataKey="monthLabel"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: string) => v.split(' ')[0].slice(0, 3)}
                  />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(Number(v) / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0))} />
                  <Legend />
                  <Bar dataKey="totalPagar" name="A pagar" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="totalReceber" name="A receber" fill="#22c55e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <ScrollArea className="mt-4 h-40">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="pb-2 font-medium">Mês</th>
                    <th className="pb-2 text-right font-medium">Pagar</th>
                    <th className="pb-2 text-right font-medium">Receber</th>
                    <th className="pb-2 text-right font-medium">Pago</th>
                    <th className="pb-2 text-right font-medium">Recebido</th>
                    <th className="pb-2 text-right font-medium">Saldo</th>
                  </tr>
                </thead>
                <tbody>
                  {monthly.map((m) => (
                    <tr key={m.month} className="border-b border-border/50">
                      <td className="py-2 capitalize">{m.monthLabel}</td>
                      <td className="py-2 text-right text-destructive">{formatCurrency(m.totalPagar)}</td>
                      <td className="py-2 text-right text-success">{formatCurrency(m.totalReceber)}</td>
                      <td className="py-2 text-right">{formatCurrency(m.totalPago)}</td>
                      <td className="py-2 text-right">{formatCurrency(m.totalRecebido)}</td>
                      <td className="py-2 text-right font-medium">{formatCurrency(m.saldo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="projection">
            <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={projection} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="dateLabel" tick={{ fontSize: 10 }} interval={4} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(Number(v) / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0))} />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="entradas"
                    name="Entradas previstas"
                    stroke="#22c55e"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="saidas"
                    name="Saídas previstas"
                    stroke="#ef4444"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="saldoAcumulado"
                    name="Saldo acumulado"
                    stroke="#2563eb"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </TabsContent>

          <TabsContent value="suppliers">
            <ScrollArea className="h-[320px]">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="pb-2 font-medium">Fornecedor / Cliente</th>
                    <th className="pb-2 text-right font-medium">Total a pagar</th>
                    <th className="pb-2 text-right font-medium">Total a receber</th>
                    <th className="pb-2 text-right font-medium">Transações</th>
                  </tr>
                </thead>
                <tbody>
                  {bySupplier.map((s) => (
                    <tr key={s.name} className="border-b border-border/50">
                      <td className="py-2 font-medium">{s.name}</td>
                      <td className="py-2 text-right text-destructive">
                        {s.totalPagar > 0 ? formatCurrency(s.totalPagar) : '-'}
                      </td>
                      <td className="py-2 text-right text-success">
                        {s.totalReceber > 0 ? formatCurrency(s.totalReceber) : '-'}
                      </td>
                      <td className="py-2 text-right text-muted-foreground">{s.count}</td>
                    </tr>
                  ))}
                  {bySupplier.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-muted-foreground">
                        Nenhum dado disponível
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}
