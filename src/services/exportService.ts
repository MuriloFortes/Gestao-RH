import * as XLSX from 'xlsx'
import type { AppData, Company } from '@/types'
import { getCompanyName } from '@/services/companyService'
import { CATEGORY_LABELS, PURCHASE_STATUS_LABELS } from '@/services/purchaseService'
import { INVENTORY_CATEGORY_LABELS, STOCK_LEVEL_LABELS, getStockLevel } from '@/services/inventoryService'
import { EXAM_STATUS_LABELS, EXAM_TYPE_LABELS } from '@/services/rhService'

function downloadWorkbook(wb: XLSX.WorkBook, filename: string): void {
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'binary' })
  const buf = new ArrayBuffer(wbout.length)
  const view = new Uint8Array(buf)
  for (let i = 0; i < wbout.length; i++) view[i] = wbout.charCodeAt(i) & 0xFF
  const blob = new Blob([buf], { type: 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function companyLabel(companies: Company[], id: string): string {
  return getCompanyName(companies, id)
}

export function exportTransactionsExcel(data: AppData, companyFilter: string = 'all'): void {
  const rows = data.transactions
    .filter((t) => companyFilter === 'all' || t.companyId === companyFilter)
    .map((t) => ({
      Empresa: companyLabel(data.companies, t.companyId),
      Tipo: t.type === 'pagar' ? 'Pagar' : 'Receber',
      Descrição: t.description,
      'Fornecedor/Cliente': t.supplierOrClient,
      Valor: t.value,
      'Data Vencimento': t.dueDate,
      'Data Pagamento': t.paymentDate ?? '',
      Status: t.status === 'pago' ? 'Pago' : 'Pendente',
      Observações: t.notes ?? '',
    }))

  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Contas')
  downloadWorkbook(wb, `contas-${new Date().toISOString().split('T')[0]}.xlsx`)
}

export function exportPurchasesExcel(data: AppData, companyFilter: string = 'all'): void {
  const needs = data.purchaseNeeds
    .filter((p) => companyFilter === 'all' || p.companyId === companyFilter)
    .map((p) => ({
      Empresa: companyLabel(data.companies, p.companyId),
      Produto: p.productName,
      Categoria: CATEGORY_LABELS[p.category],
      Quantidade: p.quantity,
      Unidade: p.unit,
      Status: PURCHASE_STATUS_LABELS[p.status],
      Observações: p.notes ?? '',
    }))

  const quotes = data.quotes
    .filter((q) => companyFilter === 'all' || q.companyId === companyFilter)
    .map((q) => {
      const product = data.purchaseNeeds.find((p) => p.id === q.productId)
      return {
        Empresa: companyLabel(data.companies, q.companyId),
        Produto: product?.productName ?? '',
        Fornecedor: q.supplier,
        'Valor Unit.': q.unitPrice,
        Quantidade: q.quotedQuantity,
        Total: q.unitPrice * q.quotedQuantity,
        'Prazo (dias)': q.deliveryDays,
        'Entrega prevista': q.expectedDeliveryDate ?? '',
        Validade: q.validityDate,
      }
    })

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(needs), 'Necessidades')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(quotes), 'Cotações')
  downloadWorkbook(wb, `compras-${new Date().toISOString().split('T')[0]}.xlsx`)
}

export function exportInventoryExcel(data: AppData, companyFilter: string = 'all'): void {
  const items = data.inventoryItems
    .filter((i) => companyFilter === 'all' || i.companyId === companyFilter)
    .map((i) => ({
      Empresa: companyLabel(data.companies, i.companyId),
      Produto: i.name,
      Categoria: INVENTORY_CATEGORY_LABELS[i.category],
      'Qtd. Atual': i.currentQuantity,
      'Qtd. Mínima': i.minimumQuantity,
      Unidade: i.unit,
      Nível: STOCK_LEVEL_LABELS[getStockLevel(i)],
      Local: i.location ?? '',
    }))

  const movements = data.stockMovements
    .filter((m) => companyFilter === 'all' || m.companyId === companyFilter)
    .map((m) => {
      const item = data.inventoryItems.find((i) => i.id === m.itemId)
      return {
        Empresa: companyLabel(data.companies, m.companyId),
        Item: item?.name ?? '',
        Tipo: m.type,
        Quantidade: m.quantity,
        'Saldo anterior': m.previousQuantity,
        'Novo saldo': m.newQuantity,
        Data: m.date,
        Motivo: m.reason ?? '',
      }
    })

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(items), 'Estoque')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(movements), 'Movimentações')
  downloadWorkbook(wb, `estoque-${new Date().toISOString().split('T')[0]}.xlsx`)
}

export function exportRHExcel(data: AppData, companyFilter: string = 'all'): void {
  const employees = data.employees
    .filter((e) => companyFilter === 'all' || e.companyId === companyFilter)
    .map((e) => ({
      Empresa: companyLabel(data.companies, e.companyId),
      Nome: e.name,
      Cargo: e.role,
      Admissão: e.admissionDate,
      'E-mail': e.email ?? '',
      Status: e.status,
    }))

  const benefits = data.benefits
    .filter((b) => companyFilter === 'all' || b.companyId === companyFilter)
    .map((b) => {
      const emp = data.employees.find((e) => e.id === b.employeeId)
      return {
        Empresa: companyLabel(data.companies, b.companyId),
        Colaborador: emp?.name ?? '',
        Benefício: b.type,
        Valor: b.valueOrDescription,
        Inclusão: b.inclusionDate,
        Exclusão: b.exclusionDate ?? '',
        Status: b.status,
      }
    })

  const exams = data.exams
    .filter((e) => companyFilter === 'all' || e.companyId === companyFilter)
    .map((e) => {
      const emp = data.employees.find((emp) => emp.id === e.employeeId)
      return {
        Empresa: companyLabel(data.companies, e.companyId),
        Colaborador: emp?.name ?? '',
        Tipo: EXAM_TYPE_LABELS[e.examType],
        Programado: e.scheduledDate,
        Realizado: e.completedDate ?? '',
        Status: EXAM_STATUS_LABELS[e.status],
        Clínica: e.clinic,
      }
    })

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(employees), 'Colaboradores')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(benefits), 'Benefícios')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(exams), 'Exames')
  downloadWorkbook(wb, `rh-${new Date().toISOString().split('T')[0]}.xlsx`)
}

export function exportConsolidatedExcel(data: AppData, companyFilter: string = 'all'): void {
  const filter = companyFilter
  const summary = data.companies
    .filter((c) => filter === 'all' || c.id === filter)
    .map((c) => {
      const tx = data.transactions.filter((t) => t.companyId === c.id)
      const pendingPay = tx.filter((t) => t.type === 'pagar' && t.status === 'pendente')
      const pendingRec = tx.filter((t) => t.type === 'receber' && t.status === 'pendente')
      return {
        Empresa: c.name,
        'CNPJ': c.cnpj ?? '',
        Colaboradores: data.employees.filter((e) => e.companyId === c.id).length,
        'Contas pendentes': pendingPay.length + pendingRec.length,
        'A pagar': pendingPay.reduce((s, t) => s + t.value, 0),
        'A receber': pendingRec.reduce((s, t) => s + t.value, 0),
        'Itens estoque': data.inventoryItems.filter((i) => i.companyId === c.id).length,
        Exames: data.exams.filter((e) => e.companyId === c.id).length,
      }
    })

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), 'Resumo por Empresa')

  // Build full workbook
  const txRows = data.transactions
    .filter((t) => filter === 'all' || t.companyId === filter)
    .map((t) => ({
      Empresa: companyLabel(data.companies, t.companyId),
      Descrição: t.description,
      Tipo: t.type,
      Valor: t.value,
      Vencimento: t.dueDate,
      Status: t.status,
    }))
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(txRows), 'Contas')
  downloadWorkbook(wb, `consolidado-${new Date().toISOString().split('T')[0]}.xlsx`)
}

export function exportDashboardSummaryExcel(data: AppData): void {
  exportConsolidatedExcel(data, 'all')
}
