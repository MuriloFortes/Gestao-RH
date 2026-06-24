import { format, parseISO, isValid } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value)
}

export function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '-'
  const date = parseISO(dateStr)
  if (!isValid(date)) return dateStr
  return format(date, 'dd/MM/yyyy', { locale: ptBR })
}

export function formatDateTime(dateStr: string): string {
  const date = parseISO(dateStr)
  if (!isValid(date)) return dateStr
  return format(date, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
}

export function formatShortDate(dateStr: string): string {
  const date = parseISO(dateStr)
  if (!isValid(date)) return dateStr
  return format(date, 'dd MMM', { locale: ptBR })
}
