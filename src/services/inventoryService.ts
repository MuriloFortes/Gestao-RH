import type {
  InventoryCategory,
  InventoryItem,
  PurchaseNeed,
  StockLevel,
  StockMovement,
  StockMovementType,
} from '@/types'
import { generateId } from '@/lib/utils'
import { todayISO } from '@/utils/dateUtils'

export const INVENTORY_CATEGORY_LABELS: Record<InventoryCategory, string> = {
  higiene: 'Higiene',
  limpeza: 'Limpeza',
  copa: 'Copa / Cozinha',
  escritorio: 'Escritório',
  outros: 'Outros',
}

export const STOCK_LEVEL_LABELS: Record<StockLevel, string> = {
  ok: 'Normal',
  baixo: 'Estoque baixo',
  critico: 'Crítico',
}

export function getStockLevel(item: InventoryItem): StockLevel {
  if (item.currentQuantity <= 0) return 'critico'
  if (item.currentQuantity < item.minimumQuantity * 0.5) return 'critico'
  if (item.currentQuantity < item.minimumQuantity) return 'baixo'
  return 'ok'
}

export function getLowStockItems(items: InventoryItem[]): InventoryItem[] {
  return items.filter((item) => getStockLevel(item) !== 'ok')
}

export function getCriticalStockItems(items: InventoryItem[]): InventoryItem[] {
  return items.filter((item) => getStockLevel(item) === 'critico')
}

export function getSuggestedReorderQuantity(item: InventoryItem): number {
  return Math.max(item.minimumQuantity * 2 - item.currentQuantity, item.minimumQuantity)
}

export function createPurchaseNeedFromItem(item: InventoryItem): PurchaseNeed {
  const qty = getSuggestedReorderQuantity(item)
  return {
    id: generateId(),
    companyId: item.companyId,
    productName: item.name,
    category: item.category === 'escritorio' ? 'escritorio' : 'insumo',
    quantity: qty,
    unit: item.unit,
    status: 'nao_comprado',
    createdAt: todayISO(),
    notes: `Reposição automática — estoque atual: ${item.currentQuantity} ${item.unit} (mín: ${item.minimumQuantity})`,
  }
}

export function applyMovement(
  item: InventoryItem,
  type: StockMovementType,
  quantity: number,
  reason?: string,
  date?: string,
): { item: InventoryItem; movement: StockMovement } {
  const previousQuantity = item.currentQuantity
  let newQuantity = previousQuantity

  if (type === 'entrada') newQuantity = previousQuantity + quantity
  else if (type === 'saida') newQuantity = Math.max(0, previousQuantity - quantity)
  else newQuantity = quantity

  const movement: StockMovement = {
    id: generateId(),
    companyId: item.companyId,
    itemId: item.id,
    type,
    quantity,
    previousQuantity,
    newQuantity,
    date: date ?? todayISO(),
    reason,
    createdAt: new Date().toISOString(),
  }

  const updatedItem: InventoryItem = {
    ...item,
    currentQuantity: newQuantity,
    lastRestockedAt: type === 'entrada' ? (date ?? todayISO()) : item.lastRestockedAt,
  }

  return { item: updatedItem, movement }
}

export function getMovementsForItem(movements: StockMovement[], itemId: string): StockMovement[] {
  return movements
    .filter((m) => m.itemId === itemId)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
}

export function getInventoryStats(items: InventoryItem[]) {
  const low = getLowStockItems(items)
  const critical = getCriticalStockItems(items)
  return {
    total: items.length,
    lowCount: low.length,
    criticalCount: critical.length,
    okCount: items.length - low.length,
    lowItems: low,
    criticalItems: critical,
  }
}
