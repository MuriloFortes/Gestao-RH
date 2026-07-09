import { describe, it, expect, beforeEach, vi } from 'vitest'
import { loadData, saveData, clearAllData, getDataSizeEstimate, exportBackup, STORAGE_KEY } from '../storageService'
import type { AppData } from '@/types'

const mockData: AppData = {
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

const store = new Map<string, string>()

beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', {
    getItem: vi.fn((key: string) => store.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { store.set(key, value) }),
    removeItem: vi.fn((key: string) => { store.delete(key) }),
    clear: vi.fn(() => store.clear()),
    get length() { return store.size },
    key: vi.fn((i: number) => [...store.keys()][i] ?? null),
  })
})

describe('saveData / loadData', () => {
  it('salva e carrega dados', () => {
    saveData(mockData)
    const loaded = loadData()
    expect(loaded).toEqual(mockData)
  })

  it('retorna null se vazio', () => {
    expect(loadData()).toBeNull()
  })
})

describe('clearAllData', () => {
  it('remove dados do storage', () => {
    saveData(mockData)
    clearAllData()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })
})

describe('getDataSizeEstimate', () => {
  it('retorna 0 se vazio', () => {
    expect(getDataSizeEstimate()).toBe(0)
  })

  it('retorna tamanho estimado', () => {
    saveData(mockData)
    expect(getDataSizeEstimate()).toBeGreaterThan(0)
  })
})

describe('exportBackup', () => {
  it('cria link de download', () => {
    const create = vi.spyOn(document, 'createElement')
    exportBackup(mockData)
    expect(create).toHaveBeenCalledWith('a')
    create.mockRestore()
  })
})
