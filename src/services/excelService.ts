import * as XLSX from 'xlsx'
import type { Transaction, TransactionStatus, TransactionType } from '@/types'
import { generateId } from '@/lib/utils'

export interface ExcelImportRow {
  tipo: string
  descricao: string
  fornecedorCliente: string
  valor: number
  dataVencimento: string
  dataPagamento?: string
  status?: string
}

export interface ExcelImportPreview {
  valid: ExcelImportRow[]
  errors: { row: number; message: string }[]
}

const EXPECTED_HEADERS = [
  'Tipo',
  'Descrição',
  'Fornecedor/Cliente',
  'Valor',
  'Data Vencimento',
  'Data Pagamento',
  'Status',
]

export function generateSampleSpreadsheet(): void {
  const data = [
    EXPECTED_HEADERS,
    ['Pagar', 'Conta de água', 'Sabesp', 180.5, '2025-07-01', '', 'Pendente'],
    ['Receber', 'Serviço mensal', 'Cliente XYZ', 3500, '2025-07-05', '', 'Pendente'],
    ['Pagar', 'Material de escritório', 'Papelaria Central', 450, '2025-07-10', '2025-07-08', 'Pago'],
  ]

  const ws = XLSX.utils.aoa_to_sheet(data)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Contas')
  XLSX.writeFile(wb, 'exemplo-contas.xlsx')
}

function normalizeType(value: string): TransactionType | null {
  const v = value.toLowerCase().trim()
  if (v === 'pagar' || v === 'pay') return 'pagar'
  if (v === 'receber' || v === 'receive') return 'receber'
  return null
}

function normalizeStatus(value: string | undefined, paymentDate?: string): TransactionStatus {
  if (paymentDate) return 'pago'
  const v = (value ?? '').toLowerCase().trim()
  if (v === 'pago' || v === 'paid') return 'pago'
  return 'pendente'
}

function parseExcelDate(value: unknown): string | null {
  if (!value) return null
  if (typeof value === 'number') {
    const date = XLSX.SSF.parse_date_code(value)
    if (!date) return null
    const iso = `${date.y}-${String(date.m).padStart(2, '0')}-${String(date.d).padStart(2, '0')}`
    return iso
  }
  if (typeof value === 'string') {
    const parts = value.split(/[/-]/)
    if (parts.length === 3) {
      if (parts[0].length === 4) return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
    }
  }
  return null
}

export async function parseTransactionsExcel(file: File): Promise<ExcelImportPreview> {
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array' })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })

  const valid: ExcelImportRow[] = []
  const errors: { row: number; message: string }[] = []

  rows.forEach((row, index) => {
    const rowNum = index + 2
    const tipo = normalizeType(String(row['Tipo'] ?? row['tipo'] ?? ''))
    const descricao = String(row['Descrição'] ?? row['Descricao'] ?? row['descricao'] ?? '').trim()
    const fornecedor = String(
      row['Fornecedor/Cliente'] ?? row['Fornecedor'] ?? row['fornecedor'] ?? '',
    ).trim()
    const valorRaw = row['Valor'] ?? row['valor']
    const valor = typeof valorRaw === 'number' ? valorRaw : parseFloat(String(valorRaw).replace(',', '.'))
    const dataVenc = parseExcelDate(row['Data Vencimento'] ?? row['data vencimento'])
    const dataPag = parseExcelDate(row['Data Pagamento'] ?? row['data pagamento'])
    const statusRaw = String(row['Status'] ?? row['status'] ?? '')

    if (!tipo) {
      errors.push({ row: rowNum, message: 'Tipo inválido (use Pagar ou Receber)' })
      return
    }
    if (!descricao) {
      errors.push({ row: rowNum, message: 'Descrição obrigatória' })
      return
    }
    if (Number.isNaN(valor) || valor <= 0) {
      errors.push({ row: rowNum, message: 'Valor inválido' })
      return
    }
    if (!dataVenc) {
      errors.push({ row: rowNum, message: 'Data de vencimento inválida' })
      return
    }

    valid.push({
      tipo,
      descricao,
      fornecedorCliente: fornecedor || 'Não informado',
      valor,
      dataVencimento: dataVenc,
      dataPagamento: dataPag ?? undefined,
      status: statusRaw,
    })
  })

  return { valid, errors }
}

export function rowsToTransactions(rows: ExcelImportRow[], companyId: string): Transaction[] {
  const now = new Date().toISOString()
  return rows.map((row) => ({
    id: generateId(),
    companyId,
    description: row.descricao,
    type: row.tipo as TransactionType,
    value: row.valor,
    dueDate: row.dataVencimento,
    paymentDate: row.dataPagamento,
    status: normalizeStatus(row.status, row.dataPagamento),
    supplierOrClient: row.fornecedorCliente,
    createdAt: now,
  }))
}
