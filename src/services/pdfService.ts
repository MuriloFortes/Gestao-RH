import { jsPDF } from 'jspdf'
import autoTableFn from 'jspdf-autotable'
import { toast } from 'sonner'
import type { AppData } from '@/types'
import { getCompanyName } from '@/services/companyService'
import { formatCurrency } from '@/utils/formatters'

function addHeader(doc: jsPDF, title: string, subtitle: string) {
  doc.setFontSize(18)
  doc.text(title, 14, 20)
  doc.setFontSize(10)
  doc.setTextColor(100)
  doc.text(subtitle, 14, 28)
  doc.setTextColor(0)
}

function addFooter(doc: jsPDF) {
  try {
    const pageCount = doc.getNumberOfPages()
    doc.setFontSize(8)
    doc.setTextColor(180)
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i)
      doc.text(
        `Página ${i} de ${pageCount} — ${new Date().toLocaleString('pt-BR')}`,
        14,
        doc.internal.pageSize.height - 10,
      )
    }
    doc.setTextColor(0)
  } catch {
    // Footer opcional, ignora erro
  }
}

let _lastTableY = 36

function writeTable(doc: jsPDF, options: Record<string, unknown>) {
  if (typeof autoTableFn !== 'function') {
    throw new Error('Plugin jspdf-autotable não carregado corretamente.')
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = autoTableFn(doc, options) as any
  _lastTableY = result?.finalY ?? (doc as any).lastAutoTable?.finalY ?? 36
}

function lastTableY(): number {
  return _lastTableY
}

function safeSave(doc: jsPDF, filename: string) {
  try {
    doc.save(filename)
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido'
    toast.error('Falha ao gerar PDF', { description: msg })
    throw err
  }
}

export function exportDashboardPDF(data: AppData, filter: string = 'all'): void {
  try {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    addHeader(doc, 'Dashboard Consolidado', new Date().toLocaleDateString('pt-BR'))

    let y = 36

    const summaryRows: [string, string][] = [
      ['Total de transações', String(data.transactions.filter((t) => filter === 'all' || t.companyId === filter).length)],
      ['A pagar (pendente)', formatCurrency(
        data.transactions.filter((t) => (filter === 'all' || t.companyId === filter) && t.type === 'pagar' && t.status === 'pendente')
          .reduce((s, t) => s + t.value, 0),
      )],
      ['A receber (pendente)', formatCurrency(
        data.transactions.filter((t) => (filter === 'all' || t.companyId === filter) && t.type === 'receber' && t.status === 'pendente')
          .reduce((s, t) => s + t.value, 0),
      )],
      ['Necessidades de compra', String(data.purchaseNeeds.filter((p) => filter === 'all' || p.companyId === filter).length)],
      ['Cotações ativas', String(data.quotes.filter((q) => filter === 'all' || q.companyId === filter).length)],
      ['Itens em estoque', String(data.inventoryItems.filter((i) => filter === 'all' || i.companyId === filter).length)],
      ['Colaboradores ativos', String(data.employees.filter((e) => e.status === 'ativo' && (filter === 'all' || e.companyId === filter)).length)],
      ['Exames agendados', String(data.exams.filter((e) => e.status === 'agendado' && (filter === 'all' || e.companyId === filter)).length)],
    ]

    writeTable(doc, {
      startY: y,
      head: [['Indicador', 'Valor']],
      body: summaryRows,
      theme: 'striped',
      styles: { fontSize: 10 },
      headStyles: { fillColor: [37, 99, 235] },
    })
    y = lastTableY() + 10

    const txRows = data.transactions
      .filter((t) => filter === 'all' || t.companyId === filter)
      .map((t) => [
        t.description,
        t.type === 'pagar' ? 'Pagar' : 'Receber',
        formatCurrency(t.value),
        t.dueDate,
        t.supplierOrClient,
        t.status,
      ])

    if (txRows.length > 0) {
      doc.setFontSize(14)
      doc.text('Contas a Pagar/Receber', 14, y)
      y += 6
      writeTable(doc, {
        startY: y,
        head: [['Descrição', 'Tipo', 'Valor', 'Vencimento', 'Fornecedor', 'Status']],
        body: txRows.slice(0, 50),
        theme: 'striped',
        styles: { fontSize: 9 },
        headStyles: { fillColor: [37, 99, 235] },
      })
      y = lastTableY() + 10
    }

    const invRows = data.inventoryItems
      .filter((i) => filter === 'all' || i.companyId === filter)
      .map((i) => [i.name, String(i.currentQuantity), String(i.minimumQuantity), i.unit, i.location ?? '-'])

    if (invRows.length > 0) {
      doc.setFontSize(14)
      doc.text('Estoque', 14, y)
      y += 6
      writeTable(doc, {
        startY: y,
        head: [['Item', 'Qtd.', 'Mín.', 'Un.', 'Local']],
        body: invRows,
        theme: 'striped',
        styles: { fontSize: 9 },
        headStyles: { fillColor: [37, 99, 235] },
      })
      y = lastTableY() + 10
    }

    const empRows = data.employees
      .filter((e) => filter === 'all' || e.companyId === filter)
      .map((e) => [e.name, e.role, e.status, e.email ?? '-'])

    if (empRows.length > 0) {
      doc.setFontSize(14)
      doc.text('Colaboradores', 14, y)
      y += 6
      writeTable(doc, {
        startY: y,
        head: [['Nome', 'Cargo', 'Status', 'E-mail']],
        body: empRows,
        theme: 'striped',
        styles: { fontSize: 9 },
        headStyles: { fillColor: [37, 99, 235] },
      })
    }

    addFooter(doc)
    safeSave(doc, `dashboard-${new Date().toISOString().split('T')[0]}.pdf`)
    toast.success('PDF exportado com sucesso')
  } catch (err) {
    toast.error('Erro ao exportar PDF do Dashboard')
    console.error(err)
  }
}

export function exportTransactionsPDF(data: AppData, companyFilter: string = 'all'): void {
  try {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    const companyLabel = companyFilter === 'all' ? 'Todas as empresas' : getCompanyName(data.companies, companyFilter)
    addHeader(doc, 'Contas a Pagar/Receber', companyLabel)

    const rows = data.transactions
      .filter((t) => companyFilter === 'all' || t.companyId === companyFilter)
      .map((t) => [
        t.description,
        t.type === 'pagar' ? 'Pagar' : 'Receber',
        formatCurrency(t.value),
        t.dueDate,
        t.paymentDate ?? '-',
        t.supplierOrClient,
        t.status,
      ])

    writeTable(doc, {
      startY: 36,
      head: [['Descrição', 'Tipo', 'Valor', 'Vencimento', 'Pagamento', 'Fornecedor', 'Status']],
      body: rows,
      theme: 'striped',
      styles: { fontSize: 8 },
      headStyles: { fillColor: [37, 99, 235] },
    })

    addFooter(doc)
    safeSave(doc, `contas-${new Date().toISOString().split('T')[0]}.pdf`)
    toast.success('PDF exportado com sucesso')
  } catch (err) {
    toast.error('Erro ao exportar PDF de contas')
    console.error(err)
  }
}

export function exportPurchasesPDF(data: AppData, companyFilter: string = 'all'): void {
  try {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    const companyLabel = companyFilter === 'all' ? 'Todas as empresas' : getCompanyName(data.companies, companyFilter)
    addHeader(doc, 'Compras e Fornecedores', companyLabel)

    const needRows = data.purchaseNeeds
      .filter((p) => companyFilter === 'all' || p.companyId === companyFilter)
      .map((p) => [p.productName, p.category, String(p.quantity), p.unit, p.status])

    doc.setFontSize(14)
    doc.text('Necessidades', 14, 36)
    writeTable(doc, {
      startY: 42,
      head: [['Produto', 'Categoria', 'Qtd.', 'Un.', 'Status']],
      body: needRows,
      theme: 'striped',
      styles: { fontSize: 9 },
      headStyles: { fillColor: [37, 99, 235] },
    })

    let y = lastTableY() + 10
    const quoteRows = data.quotes
      .filter((q) => companyFilter === 'all' || q.companyId === companyFilter)
      .map((q) => {
        const product = data.purchaseNeeds.find((p) => p.id === q.productId)
        return [product?.productName ?? '-', q.supplier, formatCurrency(q.unitPrice), String(q.quotedQuantity), formatCurrency(q.unitPrice * q.quotedQuantity), q.validityDate]
      })

    if (quoteRows.length > 0) {
      doc.setFontSize(14)
      doc.text('Cotações', 14, y)
      y += 6
      writeTable(doc, {
        startY: y,
        head: [['Produto', 'Fornecedor', 'Unit.', 'Qtd.', 'Total', 'Validade']],
        body: quoteRows,
        theme: 'striped',
        styles: { fontSize: 9 },
        headStyles: { fillColor: [37, 99, 235] },
      })
    }

    addFooter(doc)
    safeSave(doc, `compras-${new Date().toISOString().split('T')[0]}.pdf`)
    toast.success('PDF exportado com sucesso')
  } catch (err) {
    toast.error('Erro ao exportar PDF de compras')
    console.error(err)
  }
}

export function exportInventoryPDF(data: AppData, companyFilter: string = 'all'): void {
  try {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    const companyLabel = companyFilter === 'all' ? 'Todas as empresas' : getCompanyName(data.companies, companyFilter)
    addHeader(doc, 'Controle de Estoque', companyLabel)

    const rows = data.inventoryItems
      .filter((i) => companyFilter === 'all' || i.companyId === companyFilter)
      .map((i) => [i.name, i.category, String(i.currentQuantity), String(i.minimumQuantity), i.unit, i.location ?? '-'])

    writeTable(doc, {
      startY: 36,
      head: [['Item', 'Categoria', 'Qtd.', 'Mín.', 'Un.', 'Local']],
      body: rows,
      theme: 'striped',
      styles: { fontSize: 9 },
      headStyles: { fillColor: [37, 99, 235] },
    })

    addFooter(doc)
    safeSave(doc, `estoque-${new Date().toISOString().split('T')[0]}.pdf`)
    toast.success('PDF exportado com sucesso')
  } catch (err) {
    toast.error('Erro ao exportar PDF do estoque')
    console.error(err)
  }
}

export function exportRHPDF(data: AppData, companyFilter: string = 'all'): void {
  try {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' })
    const companyLabel = companyFilter === 'all' ? 'Todas as empresas' : getCompanyName(data.companies, companyFilter)
    addHeader(doc, 'RH — Colaboradores e Benefícios', companyLabel)

    const empRows = data.employees
      .filter((e) => companyFilter === 'all' || e.companyId === companyFilter)
      .map((e) => [e.name, e.role, e.admissionDate, e.status, e.email ?? '-'])

    writeTable(doc, {
      startY: 36,
      head: [['Nome', 'Cargo', 'Admissão', 'Status', 'E-mail']],
      body: empRows,
      theme: 'striped',
      styles: { fontSize: 8 },
      headStyles: { fillColor: [37, 99, 235] },
    })

    addFooter(doc)
    safeSave(doc, `rh-${new Date().toISOString().split('T')[0]}.pdf`)
    toast.success('PDF exportado com sucesso')
  } catch (err) {
    toast.error('Erro ao exportar PDF do RH')
    console.error(err)
  }
}
