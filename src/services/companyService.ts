import type { AppData, Company } from '@/types'
import { generateId } from '@/lib/utils'
import { todayISO } from '@/utils/dateUtils'

export type CompanyFilter = 'all' | string

const FILTER_STORAGE_KEY = 'gestao-integrada-company-filter'

export const COMPANY_COLORS = [
  '#2563eb',
  '#7c3aed',
  '#059669',
  '#d97706',
  '#dc2626',
  '#0891b2',
  '#4f46e5',
  '#be185d',
]

export function loadCompanyFilter(): CompanyFilter {
  try {
    const v = localStorage.getItem(FILTER_STORAGE_KEY)
    return v ?? 'all'
  } catch {
    return 'all'
  }
}

export function saveCompanyFilter(filter: CompanyFilter): void {
  localStorage.setItem(FILTER_STORAGE_KEY, filter)
}

export function createCompany(name: string, color?: string, tradeName?: string, cnpj?: string): Company {
  return {
    id: generateId(),
    name,
    tradeName,
    cnpj,
    color: color ?? COMPANY_COLORS[0],
    active: true,
    createdAt: todayISO(),
  }
}

export function getCompanyById(companies: Company[], id: string): Company | undefined {
  return companies.find((c) => c.id === id)
}

export function getCompanyName(companies: Company[], id: string): string {
  return getCompanyById(companies, id)?.name ?? 'Empresa'
}

export function getCompanyColor(companies: Company[], id: string): string {
  return getCompanyById(companies, id)?.color ?? '#64748b'
}

export function filterByCompany<T extends { companyId: string }>(
  items: T[],
  filter: CompanyFilter,
): T[] {
  if (filter === 'all') return items
  return items.filter((item) => item.companyId === filter)
}

export function filterAppDataByCompany(data: AppData, filter: CompanyFilter): AppData {
  if (filter === 'all') return data
  const employeeIds = new Set(
    data.employees.filter((e) => e.companyId === filter).map((e) => e.id),
  )
  const purchaseIds = new Set(
    data.purchaseNeeds.filter((p) => p.companyId === filter).map((p) => p.id),
  )
  const inventoryIds = new Set(
    data.inventoryItems.filter((i) => i.companyId === filter).map((i) => i.id),
  )

  return {
    ...data,
    transactions: filterByCompany(data.transactions, filter),
    purchaseNeeds: filterByCompany(data.purchaseNeeds, filter),
    quotes: data.quotes.filter((q) => purchaseIds.has(q.productId)),
    inventoryItems: filterByCompany(data.inventoryItems, filter),
    stockMovements: data.stockMovements.filter((m) => inventoryIds.has(m.itemId)),
    employees: filterByCompany(data.employees, filter),
    benefits: data.benefits.filter((b) => employeeIds.has(b.employeeId)),
    benefitHistory: data.benefitHistory,
    exams: data.exams.filter((e) => employeeIds.has(e.employeeId)),
    notifications: data.notifications,
  }
}

export function resolveCompanyIdForCreate(
  filter: CompanyFilter,
  companies: Company[],
  explicit?: string,
): string {
  if (explicit) return explicit
  if (filter !== 'all') return filter
  const active = companies.filter((c) => c.active)
  if (active.length === 0) throw new Error('Cadastre uma empresa primeiro')
  return active[0].id
}

export function ensureMultiCompany(data: AppData): AppData {
  let companies = data.companies ?? []

  if (companies.length === 0) {
    const primary = createCompany('Empresa Principal', COMPANY_COLORS[0], 'Empresa Principal Ltda')
    const secondary = createCompany('Empresa Beta', COMPANY_COLORS[1], 'Beta Serviços ME')
    companies = [primary, secondary]
  }

  const primaryId = companies[0].id
  const secondaryId = companies[1]?.id

  const withIds: AppData = {
    ...data,
    companies,
    transactions: data.transactions.map((t, i) => ({
      ...t,
      companyId: t.companyId ?? (secondaryId && i % 5 === 4 ? secondaryId : primaryId),
    })),
    purchaseNeeds: data.purchaseNeeds.map((p, i) => ({
      ...p,
      companyId: p.companyId ?? (secondaryId && i % 3 === 2 ? secondaryId : primaryId),
    })),
    quotes: data.quotes.map((q) => {
      const product = data.purchaseNeeds.find((p) => p.id === q.productId)
      return {
        ...q,
        companyId: q.companyId ?? product?.companyId ?? primaryId,
      }
    }),
    inventoryItems: data.inventoryItems.map((item, i) => ({
      ...item,
      companyId: item.companyId ?? (secondaryId && i % 4 === 3 ? secondaryId : primaryId),
    })),
    stockMovements: data.stockMovements.map((m) => {
      const item = data.inventoryItems.find((i) => i.id === m.itemId)
      return { ...m, companyId: m.companyId ?? item?.companyId ?? primaryId }
    }),
    employees: data.employees.map((e, i) => ({
      ...e,
      companyId: e.companyId ?? (secondaryId && i === 2 ? secondaryId : primaryId),
    })),
    benefits: data.benefits.map((b) => {
      const emp = data.employees.find((e) => e.id === b.employeeId)
      return { ...b, companyId: b.companyId ?? emp?.companyId ?? primaryId }
    }),
    exams: data.exams.map((ex) => {
      const emp = data.employees.find((e) => e.id === ex.employeeId)
      return { ...ex, companyId: ex.companyId ?? emp?.companyId ?? primaryId }
    }),
    timeRecords: data.timeRecords.map((tr) => {
      const emp = data.employees.find((e) => e.id === tr.employeeId)
      return { ...tr, companyId: tr.companyId ?? emp?.companyId ?? primaryId }
    }),
    benefitHistory: data.benefitHistory,
    notifications: data.notifications,
    initialized: data.initialized ?? true,
  }

  // Re-link quotes after purchaseNeeds got companyIds
  return {
    ...withIds,
    quotes: withIds.quotes.map((q) => {
      const product = withIds.purchaseNeeds.find((p) => p.id === q.productId)
      return { ...q, companyId: product?.companyId ?? q.companyId ?? primaryId }
    }),
    benefits: withIds.benefits.map((b) => {
      const emp = withIds.employees.find((e) => e.id === b.employeeId)
      return { ...b, companyId: emp?.companyId ?? b.companyId ?? primaryId }
    }),
    exams: withIds.exams.map((ex) => {
      const emp = withIds.employees.find((e) => e.id === ex.employeeId)
      return { ...ex, companyId: emp?.companyId ?? ex.companyId ?? primaryId }
    }),
    timeRecords: withIds.timeRecords.map((tr) => {
      const emp = withIds.employees.find((e) => e.id === tr.employeeId)
      return { ...tr, companyId: emp?.companyId ?? tr.companyId ?? primaryId }
    }),
    stockMovements: withIds.stockMovements.map((m) => {
      const item = withIds.inventoryItems.find((i) => i.id === m.itemId)
      return { ...m, companyId: item?.companyId ?? m.companyId ?? primaryId }
    }),
  }
}
