import { describe, it, expect } from 'vitest'
import { isOverdue, getOverdueDays, isDueToday, isDueWithinDays } from '../dateUtils'

describe('isOverdue', () => {
  it('retorna false se status e pago', () => {
    const future = '2099-01-01'
    expect(isOverdue(future, 'pago')).toBe(false)
  })

  it('retorna true se data passou e status pendente', () => {
    const past = '2020-01-01'
    expect(isOverdue(past, 'pendente')).toBe(true)
  })

  it('retorna false se data no futuro', () => {
    const future = '2099-01-01'
    expect(isOverdue(future, 'pendente')).toBe(false)
  })
})

describe('getOverdueDays', () => {
  it('retorna 0 se pago', () => {
    expect(getOverdueDays('2020-01-01', 'pago')).toBe(0)
  })

  it('retorna dias se pendente e vencido', () => {
    const days = getOverdueDays('2020-01-01', 'pendente')
    expect(days).toBeGreaterThan(1000)
  })

  it('retorna 0 se nao venceu', () => {
    const future = '2099-01-01'
    expect(getOverdueDays(future, 'pendente')).toBe(0)
  })
})

describe('isDueToday', () => {
  it('retorna true para hoje', () => {
    const today = new Date().toISOString().split('T')[0]
    expect(isDueToday(today)).toBe(true)
  })
})

describe('isDueWithinDays', () => {
  it('retorna true se vencido', () => {
    expect(isDueWithinDays('2020-01-01', 7)).toBe(true)
  })

  it('retorna true se dentro do prazo', () => {
    const future = new Date(Date.now() + 3 * 86400000).toISOString().split('T')[0]
    expect(isDueWithinDays(future, 7)).toBe(true)
  })
})
