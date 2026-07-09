import { describe, it, expect } from 'vitest'
import { normalizeAppData, getDashboardStats } from '../dataService'
import type { AppData } from '@/types'

describe('normalizeAppData', () => {
  it('preenche campos ausentes com vazio', () => {
    const result = normalizeAppData({} as any)
    expect(result.transactions).toEqual([])
    expect(result.initialized).toBe(true)
  })

  it('preserva dados existentes', () => {
    const input = {
      companies: [{ id: '1', name: 'Teste', color: '#000', active: true, createdAt: '2024-01-01' }],
      transactions: [],
      purchaseNeeds: [],
      quotes: [],
      inventoryItems: [],
      stockMovements: [],
      employees: [],
      benefits: [],
      benefitHistory: [],
      exams: [],
      notifications: [],
      timeRecords: [],
    }
    const result = normalizeAppData(input as any)
    expect(result.companies).toHaveLength(1)
    expect(result.companies[0].name).toBe('Teste')
  })
})

describe('getDashboardStats', () => {
  const emptyData: AppData = {
    companies: [],
    transactions: [],
    purchaseNeeds: [],
    quotes: [],
    inventoryItems: [],
    stockMovements: [],
    employees: [],
    benefits: [],
    benefitHistory: [],
    exams: [],
    recurringRules: [],
    budgets: [],
    timeRecords: [],
    notifications: [],
    initialized: true,
  }

  it('retorna zeros se dados vazios', () => {
    const stats = getDashboardStats(emptyData)
    expect(stats.overduePayablesToday).toHaveLength(0)
    expect(stats.totalReceivable).toBe(0)
    expect(stats.totalPayable).toBe(0)
    expect(stats.balance).toBe(0)
  })

  it('calcula totais corretamente', () => {
    const data = {
      ...emptyData,
      transactions: [
        { id: '1', companyId: '', description: 'Conta', type: 'pagar' as const, value: 100, dueDate: '2020-01-01', status: 'pendente' as const, supplierOrClient: 'Fornecedor', createdAt: '2020-01-01' },
        { id: '2', companyId: '', description: 'Receita', type: 'receber' as const, value: 500, dueDate: '2020-01-01', status: 'pendente' as const, supplierOrClient: 'Cliente', createdAt: '2020-01-01' },
        { id: '3', companyId: '', description: 'Pago', type: 'pagar' as const, value: 50, dueDate: '2020-01-01', paymentDate: '2020-01-02', status: 'pago' as const, supplierOrClient: 'Forn', createdAt: '2020-01-01' },
      ],
    }
    const stats = getDashboardStats(data)
    expect(stats.totalPayable).toBe(100)
    expect(stats.totalReceivable).toBe(500)
    expect(stats.balance).toBe(400)
    expect(stats.overduePayablesToday).toHaveLength(1)
  })
})
