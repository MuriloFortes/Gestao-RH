export type DashboardWidgetId =
  | 'module-summary'
  | 'overdue-payments'
  | 'overdue-receivables'
  | 'deliveries-today'
  | 'exams-today'
  | 'low-stock'
  | 'company-balance'
  | 'financial-balance'
  | 'cashflow-chart'
  | 'monthly-comparison'
  | 'pie-chart'
  | 'top-expenses'
  | 'supplier-summary'
  | 'upcoming-due'
  | 'upcoming-exams'

export interface DashboardWidget {
  id: DashboardWidgetId
  label: string
  visible: boolean
}

const STORAGE_KEY = 'gestao-dashboard-widgets'

const DEFAULT_WIDGETS: DashboardWidget[] = [
  { id: 'module-summary', label: 'Resumo por Módulo', visible: true },
  { id: 'overdue-payments', label: 'Pagamentos Vencidos', visible: true },
  { id: 'overdue-receivables', label: 'Recebimentos Vencidos', visible: true },
  { id: 'deliveries-today', label: 'Entregas Hoje', visible: true },
  { id: 'exams-today', label: 'Exames Hoje', visible: true },
  { id: 'low-stock', label: 'Estoque Baixo', visible: true },
  { id: 'company-balance', label: 'Saldo por Empresa', visible: true },
  { id: 'financial-balance', label: 'Saldo Financeiro', visible: true },
  { id: 'cashflow-chart', label: 'Fluxo de Caixa', visible: true },
  { id: 'monthly-comparison', label: 'Comparativo Mensal', visible: true },
  { id: 'pie-chart', label: 'Distribuição Financeira', visible: true },
  { id: 'top-expenses', label: 'Maiores Despesas', visible: true },
  { id: 'supplier-summary', label: 'Resumo por Fornecedor', visible: true },
  { id: 'upcoming-due', label: 'Próximos Vencimentos', visible: true },
  { id: 'upcoming-exams', label: 'Próximos Exames', visible: true },
]

export function loadWidgetConfig(): DashboardWidget[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_WIDGETS.map((w) => ({ ...w }))
    const parsed = JSON.parse(raw) as { id: string; label: string; visible: boolean }[]
    return DEFAULT_WIDGETS.map((def) => {
      const saved = parsed.find((p) => p.id === def.id)
      return { ...def, visible: saved ? saved.visible : def.visible }
    })
  } catch {
    return DEFAULT_WIDGETS.map((w) => ({ ...w }))
  }
}

export function saveWidgetConfig(widgets: DashboardWidget[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(widgets))
  } catch {
    // localStorage full, ignore
  }
}
