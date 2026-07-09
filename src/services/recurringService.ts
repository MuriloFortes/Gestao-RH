import type { RecurringRule, Transaction } from '@/types'
import { generateId } from '@/lib/utils'
import { todayISO } from '@/utils/dateUtils'

function getNextDueDate(rule: RecurringRule, referenceDate: string): string {
  const ref = new Date(referenceDate)
  const year = ref.getFullYear()
  const month = ref.getMonth()

  switch (rule.frequency) {
    case 'mensal': {
      const day = Math.min(rule.dueDay, new Date(year, month + 1, 0).getDate())
      const next = new Date(year, month + 1, day)
      return next.toISOString().split('T')[0]
    }
    case 'semanal': {
      const next = new Date(ref)
      next.setDate(ref.getDate() + (7 - ref.getDay() + rule.dueDay) % 7 || 7)
      return next.toISOString().split('T')[0]
    }
    case 'anual': {
      const day = Math.min(rule.dueDay, new Date(year + 1, month, 0).getDate())
      const next = new Date(year + 1, month, day)
      return next.toISOString().split('T')[0]
    }
  }
}

export function generateRecurringTransactions(
  rules: RecurringRule[],
  existing: Transaction[],
  companyFilter: string = 'all',
): { transactions: Transaction[]; updatedRules: RecurringRule[] } {
  const today = todayISO()
  const newTransactions: Transaction[] = []
  const updatedRules: RecurringRule[] = []

  const activeRules = rules.filter(
    (r) => r.active && (companyFilter === 'all' || r.companyId === companyFilter),
  )

  for (const rule of activeRules) {
    const nextDue = getNextDueDate(rule, rule.lastGenerated ?? rule.createdAt)

    if (nextDue <= today) {
      const alreadyExists = existing.some(
        (t) =>
          t.description === rule.description &&
          t.supplierOrClient === rule.supplierOrClient &&
          t.value === rule.value &&
          t.dueDate === nextDue,
      )

      if (!alreadyExists) {
        newTransactions.push({
          id: generateId(),
          companyId: rule.companyId,
          description: `[Recorrente] ${rule.description}`,
          type: rule.type,
          value: rule.value,
          dueDate: nextDue,
          status: 'pendente',
          supplierOrClient: rule.supplierOrClient,
          notes: rule.notes,
          createdAt: today,
        })
      }

      updatedRules.push({ ...rule, lastGenerated: nextDue })
    }
  }

  return { transactions: newTransactions, updatedRules }
}
