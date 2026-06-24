import { addDays, format, parseISO, isBefore, startOfDay } from 'date-fns'
import type {
  DeliveryStatus,
  PurchaseCategory,
  PurchaseNeed,
  PurchaseStatus,
  Quote,
  Transaction,
} from '@/types'
import { generateId } from '@/lib/utils'
import { todayISO } from '@/utils/dateUtils'

export const CATEGORY_LABELS: Record<PurchaseCategory, string> = {
  insumo: 'Insumo',
  material: 'Material',
  escritorio: 'Escritório',
  outros: 'Outros',
}

export const PURCHASE_STATUS_LABELS: Record<PurchaseStatus, string> = {
  nao_comprado: 'Não comprado',
  em_cotacao: 'Em cotação',
  comprado: 'Comprado',
  entregue: 'Entregue',
}

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  prevista: 'Prevista',
  recebida: 'Recebida',
  atrasada: 'Atrasada',
}

export const COMMON_UNITS = ['Unidade', 'Kg', 'L', 'Caixa', 'Resma', 'Pacote', 'Metro', 'Par']

export function getQuoteTotal(quote: Quote): number {
  return quote.unitPrice * quote.quotedQuantity
}

export function getEffectiveDeliveryStatus(quote: Quote): DeliveryStatus {
  if (quote.deliveryStatus === 'recebida') return 'recebida'
  if (
    quote.expectedDeliveryDate &&
    isBefore(startOfDay(parseISO(quote.expectedDeliveryDate)), startOfDay(new Date()))
  ) {
    return 'atrasada'
  }
  return quote.deliveryStatus
}

export function computeExpectedDeliveryDate(quoteDate: string, deliveryDays: number): string {
  return format(addDays(parseISO(quoteDate), deliveryDays), 'yyyy-MM-dd')
}

export function getQuotesForProduct(quotes: Quote[], productId: string): Quote[] {
  return quotes.filter((q) => q.productId === productId)
}

export function getCheapestQuoteId(quotes: Quote[], productId: string): string | null {
  const productQuotes = getQuotesForProduct(quotes, productId)
  if (productQuotes.length === 0) return null
  return productQuotes.reduce((best, q) =>
    getQuoteTotal(q) < getQuoteTotal(best) ? q : best,
  ).id
}

export function isCheapestQuote(quotes: Quote[], quote: Quote): boolean {
  const cheapestId = getCheapestQuoteId(quotes, quote.productId)
  return cheapestId === quote.id
}

export function getUniqueSuppliersFromQuotes(quotes: Quote[]): string[] {
  return [...new Set(quotes.map((q) => q.supplier.trim()).filter(Boolean))].sort()
}

export function createTransactionFromQuote(
  quote: Quote,
  product: PurchaseNeed,
): Transaction {
  const total = getQuoteTotal(quote)
  const dueDate = quote.expectedDeliveryDate ?? quote.validityDate

  return {
    id: generateId(),
    companyId: quote.companyId,
    description: `Compra: ${product.productName}`,
    type: 'pagar',
    value: total,
    dueDate,
    status: 'pendente',
    supplierOrClient: quote.supplier,
    notes: `Gerado da cotação (${quote.quotedQuantity} ${product.unit} × ${quote.unitPrice})`,
    createdAt: new Date().toISOString(),
  }
}

export function getDeliveries(quotes: Quote[]): Quote[] {
  return quotes
    .filter((q) => q.expectedDeliveryDate)
    .sort((a, b) => (a.expectedDeliveryDate ?? '').localeCompare(b.expectedDeliveryDate ?? ''))
}

export function getDeliveriesToday(quotes: Quote[]): Quote[] {
  const today = todayISO()
  return quotes.filter(
    (q) =>
      q.expectedDeliveryDate === today &&
      getEffectiveDeliveryStatus(q) !== 'recebida',
  )
}
