import type { AppData, Budget, Transaction } from '@/types'
import { generateId } from '@/lib/utils'

export function getBudgetStatus(data: AppData, companyFilter: string): BudgetWithSpent[] {
  const monthlyBudgets = data.budgets.filter(
    (b) => companyFilter === 'all' || b.companyId === companyFilter,
  )
  if (monthlyBudgets.length === 0) return []

  const now = new Date()
  const month = now.getMonth() + 1
  const year = now.getFullYear()

  const txFilter = (t: Transaction) =>
    (companyFilter === 'all' || t.companyId === companyFilter) &&
    t.status === 'pendente' &&
    t.type === 'pagar'

  const pendingByCategory = new Map<string, number>()
  data.transactions.filter(txFilter).forEach((t) => {
    const cat = t.supplierOrClient
    pendingByCategory.set(cat, (pendingByCategory.get(cat) ?? 0) + t.value)
  })

  return monthlyBudgets
    .filter((b) => b.month === month && b.year === year)
    .map((b) => ({
      ...b,
      spent: pendingByCategory.get(b.category) ?? 0,
    }))
    .sort((a, b) => (a.spent / a.limit) - (b.spent / b.limit))
}

export interface BudgetWithSpent extends Budget {
  spent: number
}

export function getTotalBudgetProgress(budgets: BudgetWithSpent[]): {
  totalLimit: number
  totalSpent: number
} {
  return {
    totalLimit: budgets.reduce((s, b) => s + b.limit, 0),
    totalSpent: budgets.reduce((s, b) => s + b.spent, 0),
  }
}

export function upsertBudget(
  budgets: Budget[],
  data: { companyId: string; category: string; month: number; year: number; limit: number },
): Budget[] {
  const idx = budgets.findIndex(
    (b) =>
      b.companyId === data.companyId &&
      b.category === data.category &&
      b.month === data.month &&
      b.year === data.year,
  )
  if (idx >= 0) {
    const updated = [...budgets]
    updated[idx] = { ...updated[idx], limit: data.limit }
    return updated
  }
  return [
    ...budgets,
    { id: generateId(), ...data },
  ]
}

export function deleteBudget(budgets: Budget[], id: string): Budget[] {
  return budgets.filter((b) => b.id !== id)
}
