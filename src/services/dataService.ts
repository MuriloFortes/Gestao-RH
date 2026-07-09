import type { AppData, AppNotification, Transaction } from '@/types'
import { generateId } from '@/lib/utils'
import { getLowStockItems, getStockLevel } from '@/services/inventoryService'
import { ensureMultiCompany, filterAppDataByCompany, getCompanyName, type CompanyFilter } from '@/services/companyService'
import {
  daysAgo,
  daysFromToday,
  isDueToday,
  isDueWithinDays,
  isOverdue,
  todayISO,
} from '@/utils/dateUtils'
import { parseISO, isBefore, startOfDay, addDays } from 'date-fns'
import { STORAGE_KEY } from '@/services/storageService'

const notifCache = new WeakMap<AppData, Map<string, AppNotification[]>>()

function createSeedData(): AppData {
  const today = todayISO()
  const yesterday = daysAgo(1)
  const tomorrow = daysFromToday(1)
  const in3Days = daysFromToday(3)
  const in5Days = daysFromToday(5)
  const in10Days = daysFromToday(10)
  const in15Days = daysFromToday(15)

  const emp1 = generateId()
  const emp2 = generateId()
  const emp3 = generateId()

  const prod1 = generateId()
  const prod2 = generateId()

  const base = {
    initialized: true,
    companies: [],
    transactions: [
      {
        id: generateId(),
        description: 'Aluguel do escritório',
        type: 'pagar',
        value: 4500,
        dueDate: yesterday,
        status: 'pendente',
        supplierOrClient: 'Imobiliária Central',
        createdAt: daysAgo(30),
      },
      {
        id: generateId(),
        description: 'Energia elétrica',
        type: 'pagar',
        value: 890.5,
        dueDate: today,
        status: 'pendente',
        supplierOrClient: 'Enel',
        createdAt: daysAgo(20),
      },
      {
        id: generateId(),
        description: 'Serviço de consultoria',
        type: 'receber',
        value: 12000,
        dueDate: today,
        status: 'pendente',
        supplierOrClient: 'Tech Solutions Ltda',
        createdAt: daysAgo(15),
      },
      {
        id: generateId(),
        description: 'Material de limpeza',
        type: 'pagar',
        value: 320,
        dueDate: in3Days,
        status: 'pendente',
        supplierOrClient: 'Limpeza Total',
        createdAt: daysAgo(5),
      },
      {
        id: generateId(),
        description: 'Projeto web - Fase 2',
        type: 'receber',
        value: 8500,
        dueDate: in5Days,
        status: 'pendente',
        supplierOrClient: 'Startup ABC',
        createdAt: daysAgo(10),
      },
      {
        id: generateId(),
        description: 'Internet corporativa',
        type: 'pagar',
        value: 450,
        dueDate: daysAgo(5),
        paymentDate: daysAgo(3),
        status: 'pago',
        supplierOrClient: 'Vivo Empresas',
        createdAt: daysAgo(40),
      },
      {
        id: generateId(),
        description: 'Manutenção de equipamentos',
        type: 'pagar',
        value: 1800,
        dueDate: in10Days,
        status: 'pendente',
        supplierOrClient: 'TechFix',
        createdAt: daysAgo(2),
      },
      ...Array.from({ length: 20 }, (_, i) => ({
        id: generateId(),
        description: `Transação histórica ${i + 1}`,
        type: (i % 2 === 0 ? 'pagar' : 'receber') as Transaction['type'],
        value: Math.round(200 + Math.random() * 3000),
        dueDate: daysAgo(29 - i),
        paymentDate: i % 3 === 0 ? daysAgo(28 - i) : undefined,
        status: (i % 3 === 0 ? 'pago' : 'pendente') as Transaction['status'],
        supplierOrClient: i % 2 === 0 ? 'Fornecedor A' : 'Cliente B',
        createdAt: daysAgo(35 - i),
      })),
    ],
    purchaseNeeds: [
      {
        id: prod1,
        productName: 'Papel A4 500 folhas',
        category: 'escritorio',
        quantity: 10,
        unit: 'Resma',
        status: 'em_cotacao',
        createdAt: daysAgo(7),
        notes: 'Reposição mensal',
      },
      {
        id: prod2,
        productName: 'Toner HP LaserJet',
        category: 'insumo',
        quantity: 4,
        unit: 'Unidade',
        status: 'comprado',
        createdAt: daysAgo(14),
      },
      {
        id: generateId(),
        productName: 'Cadeira ergonômica',
        category: 'material',
        quantity: 2,
        unit: 'Unidade',
        status: 'nao_comprado',
        createdAt: daysAgo(3),
      },
    ],
    quotes: [
      {
        id: generateId(),
        productId: prod1,
        supplier: 'Papelaria Express',
        unitPrice: 28.9,
        quotedQuantity: 10,
        deliveryDays: 2,
        quoteDate: daysAgo(3),
        validityDate: daysFromToday(5),
        expectedDeliveryDate: today,
        deliveryStatus: 'prevista',
        notes: 'Entrega expressa',
      },
      {
        id: generateId(),
        productId: prod1,
        supplier: 'Office Supply Co',
        unitPrice: 26.5,
        quotedQuantity: 10,
        deliveryDays: 5,
        quoteDate: daysAgo(2),
        validityDate: daysFromToday(3),
        expectedDeliveryDate: in3Days,
        deliveryStatus: 'prevista',
      },
      {
        id: generateId(),
        productId: prod2,
        supplier: 'InfoParts',
        unitPrice: 189.9,
        quotedQuantity: 4,
        deliveryDays: 7,
        quoteDate: daysAgo(10),
        validityDate: daysFromToday(1),
        expectedDeliveryDate: tomorrow,
        deliveryStatus: 'prevista',
      },
    ],
    inventoryItems: [
      {
        id: generateId(),
        name: 'Papel higiênico',
        category: 'higiene',
        currentQuantity: 8,
        minimumQuantity: 12,
        unit: 'Rolo',
        location: 'Banheiros',
        lastRestockedAt: daysAgo(14),
        createdAt: daysAgo(60),
        notes: 'Pacotes com 4 rolos',
      },
      {
        id: generateId(),
        name: 'Sabonete líquido',
        category: 'higiene',
        currentQuantity: 2,
        minimumQuantity: 4,
        unit: 'Frasco',
        location: 'Banheiros / Copa',
        lastRestockedAt: daysAgo(20),
        createdAt: daysAgo(60),
      },
      {
        id: generateId(),
        name: 'Detergente neutro',
        category: 'limpeza',
        currentQuantity: 5,
        minimumQuantity: 3,
        unit: 'Unidade',
        location: 'Depósito',
        lastRestockedAt: daysAgo(7),
        createdAt: daysAgo(45),
      },
      {
        id: generateId(),
        name: 'Álcool em gel 70%',
        category: 'higiene',
        currentQuantity: 0,
        minimumQuantity: 3,
        unit: 'Unidade',
        location: 'Recepção / Salas',
        createdAt: daysAgo(30),
        notes: 'URGENTE — repor imediatamente',
      },
      {
        id: generateId(),
        name: 'Papel toalha interfolhado',
        category: 'higiene',
        currentQuantity: 15,
        minimumQuantity: 8,
        unit: 'Pacote',
        location: 'Copa / Banheiros',
        lastRestockedAt: daysAgo(5),
        createdAt: daysAgo(50),
      },
      {
        id: generateId(),
        name: 'Desinfetante multiuso',
        category: 'limpeza',
        currentQuantity: 1,
        minimumQuantity: 4,
        unit: 'Unidade',
        location: 'Depósito',
        createdAt: daysAgo(40),
      },
      {
        id: generateId(),
        name: 'Esponja de limpeza',
        category: 'limpeza',
        currentQuantity: 6,
        minimumQuantity: 5,
        unit: 'Unidade',
        location: 'Copa',
        lastRestockedAt: daysAgo(10),
        createdAt: daysAgo(35),
      },
      {
        id: generateId(),
        name: 'Café (pacote 500g)',
        category: 'copa',
        currentQuantity: 2,
        minimumQuantity: 3,
        unit: 'Pacote',
        location: 'Copa',
        lastRestockedAt: daysAgo(8),
        createdAt: daysAgo(90),
      },
    ],
    stockMovements: [],
    employees: [
      {
        id: emp1,
        name: 'Ana Silva',
        role: 'Gerente de RH',
        admissionDate: '2022-03-15',
        email: 'ana.silva@empresa.com',
        status: 'ativo',
      },
      {
        id: emp2,
        name: 'Carlos Mendes',
        role: 'Analista Financeiro',
        admissionDate: '2021-08-01',
        email: 'carlos.mendes@empresa.com',
        status: 'ativo',
      },
      {
        id: emp3,
        name: 'Juliana Costa',
        role: 'Assistente Administrativo',
        admissionDate: '2023-01-10',
        email: 'juliana.costa@empresa.com',
        status: 'ativo',
      },
    ],
    benefits: [
      {
        id: generateId(),
        employeeId: emp1,
        type: 'Vale refeição',
        valueOrDescription: 'R$ 35,00/dia',
        inclusionDate: '2022-03-15',
        status: 'ativo',
      },
      {
        id: generateId(),
        employeeId: emp1,
        type: 'Plano saúde',
        valueOrDescription: 'Unimed - Enfermaria',
        inclusionDate: '2022-04-01',
        status: 'ativo',
      },
      {
        id: generateId(),
        employeeId: emp2,
        type: 'Vale transporte',
        valueOrDescription: 'R$ 220,00/mês',
        inclusionDate: '2021-08-01',
        status: 'ativo',
      },
    ],
    benefitHistory: [],
    exams: [
      {
        id: generateId(),
        employeeId: emp1,
        examType: 'periodico',
        scheduledDate: today,
        status: 'agendado',
        clinic: 'Clínica Ocupacional Saúde',
        notes: 'Exame anual obrigatório',
      },
      {
        id: generateId(),
        employeeId: emp2,
        examType: 'periodico',
        scheduledDate: in5Days,
        status: 'agendado',
        clinic: 'MedWork',
      },
      {
        id: generateId(),
        employeeId: emp3,
        examType: 'admissional',
        scheduledDate: in15Days,
        status: 'agendado',
        clinic: 'Clínica Ocupacional Saúde',
      },
    ],
    budgets: [],
    timeRecords: [],
    notifications: [],
  }
  return ensureMultiCompany(base as unknown as AppData)
}

export function normalizeAppData(data: Partial<AppData> & Record<string, unknown>): AppData {
  const base: AppData = {
    companies: (data.companies as AppData['companies']) ?? [],
    transactions: (data.transactions as AppData['transactions']) ?? [],
    purchaseNeeds: (data.purchaseNeeds as AppData['purchaseNeeds']) ?? [],
    quotes: (data.quotes as AppData['quotes']) ?? [],
    inventoryItems: (data.inventoryItems as AppData['inventoryItems']) ?? [],
    stockMovements: (data.stockMovements as AppData['stockMovements']) ?? [],
    employees: (data.employees as AppData['employees']) ?? [],
    benefits: (data.benefits as AppData['benefits']) ?? [],
    benefitHistory: (data.benefitHistory as AppData['benefitHistory']) ?? [],
    exams: (data.exams as AppData['exams']) ?? [],
    recurringRules: (data.recurringRules as AppData['recurringRules']) ?? [],
    budgets: (data.budgets as AppData['budgets']) ?? [],
    timeRecords: (data.timeRecords as AppData['timeRecords']) ?? [],
    notifications: (data.notifications as AppData['notifications']) ?? [],
    initialized: data.initialized ?? true,
  }
  return ensureMultiCompany(base)
}

export function getInitialData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      return ensureMultiCompany(normalizeAppData(JSON.parse(raw)))
    }
  } catch {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const corruptKey = `gestao-integrada-data-corrupt-${Date.now()}`
      localStorage.setItem(corruptKey, raw)
    }
    window.dispatchEvent(new CustomEvent('gestao-data-corrupt', {
      detail: { message: 'Dados corrompidos detectados. Backup salvo. Seed data será usada.' },
    }))
  }
  const seed = ensureMultiCompany(createSeedData())
  return seed
}

export function computeNotifications(data: AppData, companyFilter: CompanyFilter = 'all'): AppNotification[] {
  const cached = notifCache.get(data)?.get(companyFilter)
  if (cached) return cached

  const scoped = filterAppDataByCompany(data, companyFilter)
  const notifications: AppNotification[] = []
  const now = new Date().toISOString()

  const prefix = (companyId: string, msg: string) => {
    const name = companyFilter === 'all' ? `[${getCompanyName(data.companies, companyId)}] ` : ''
    return `${name}${msg}`
  }

  scoped.transactions
    .filter((t) => t.status === 'pendente' && isOverdue(t.dueDate, t.status))
    .forEach((t) => {
      notifications.push({
        id: generateId(),
        type: t.type === 'pagar' ? 'pagamento_vencido' : 'recebimento_vencido',
        title: t.type === 'pagar' ? 'Pagamento vencido' : 'Recebimento vencido',
        message: prefix(t.companyId, `${t.description} - ${t.supplierOrClient}`),
        companyId: t.companyId,
        createdAt: now,
        read: false,
        ignored: false,
      })
    })

  scoped.quotes
    .filter((q) => q.expectedDeliveryDate && isDueToday(q.expectedDeliveryDate) && q.deliveryStatus === 'prevista')
    .forEach((q) => {
      const product = scoped.purchaseNeeds.find((p) => p.id === q.productId)
      notifications.push({
        id: generateId(),
        type: 'entrega_hoje',
        title: 'Entrega programada para hoje',
        message: prefix(q.companyId, `${product?.productName ?? 'Produto'} - ${q.supplier}`),
        companyId: q.companyId,
        createdAt: now,
        read: false,
        ignored: false,
      })
    })

  scoped.exams
    .filter((e) => e.status === 'agendado' && isDueToday(e.scheduledDate))
    .forEach((e) => {
      const employee = scoped.employees.find((emp) => emp.id === e.employeeId)
      notifications.push({
        id: generateId(),
        type: 'exame_hoje',
        title: 'Exame agendado para hoje',
        message: prefix(e.companyId, `${employee?.name ?? 'Colaborador'} - ${e.examType}`),
        companyId: e.companyId,
        createdAt: now,
        read: false,
        ignored: false,
      })
    })

  data.quotes
    .filter((q) => companyFilter === 'all' || q.companyId === companyFilter)
    .filter((q) => {
      const validity = startOfDay(parseISO(q.validityDate))
      const tomorrow = startOfDay(addDays(new Date(), 1))
      return isBefore(validity, addDays(tomorrow, 1)) && !isBefore(validity, startOfDay(new Date()))
    })
    .forEach((q) => {
      const product = data.purchaseNeeds.find((p) => p.id === q.productId)
      notifications.push({
        id: generateId(),
        type: 'cotacao_vencendo',
        title: 'Cotação próxima de vencer',
        message: prefix(q.companyId, `${product?.productName ?? 'Produto'} - ${q.supplier}`),
        companyId: q.companyId,
        createdAt: now,
        read: false,
        ignored: false,
      })
    })

  getLowStockItems(scoped.inventoryItems ?? []).forEach((item) => {
    const level = getStockLevel(item)
    notifications.push({
      id: generateId(),
      type: 'estoque_baixo',
      title: level === 'critico' ? 'Estoque crítico' : 'Estoque baixo',
      message: prefix(item.companyId, `${item.name}: ${item.currentQuantity} ${item.unit} (mín: ${item.minimumQuantity})`),
      companyId: item.companyId,
      createdAt: now,
      read: false,
      ignored: false,
    })
  })

  const cacheEntry = notifCache.get(data) ?? new Map()
  cacheEntry.set(companyFilter, notifications)
  notifCache.set(data, cacheEntry)

  return notifications
}

export function getDashboardStats(data: AppData) {
  const pendingPayables = data.transactions.filter(
    (t) => t.type === 'pagar' && t.status === 'pendente',
  )
  const pendingReceivables = data.transactions.filter(
    (t) => t.type === 'receber' && t.status === 'pendente',
  )

  const overduePayablesToday = pendingPayables.filter((t) => isOverdue(t.dueDate, t.status))
  const overdueReceivablesToday = pendingReceivables.filter((t) => isOverdue(t.dueDate, t.status))

  const payablesNext7 = pendingPayables.filter((t) => isDueWithinDays(t.dueDate, 7))
  const receivablesNext7 = pendingReceivables.filter((t) => isDueWithinDays(t.dueDate, 7))

  const deliveriesToday = data.quotes.filter(
    (q) => q.expectedDeliveryDate && isDueToday(q.expectedDeliveryDate) && q.deliveryStatus === 'prevista',
  )

  const examsToday = data.exams.filter(
    (e) => e.status === 'agendado' && isDueToday(e.scheduledDate),
  )

  const lowStockItems = getLowStockItems(data.inventoryItems ?? [])
  const criticalStockItems = lowStockItems.filter((i) => getStockLevel(i) === 'critico')

  const totalReceivable = pendingReceivables.reduce((sum, t) => sum + t.value, 0)
  const totalPayable = pendingPayables.reduce((sum, t) => sum + t.value, 0)
  const balance = totalReceivable - totalPayable

  return {
    overduePayablesToday,
    overdueReceivablesToday,
    payablesNext7,
    receivablesNext7,
    deliveriesToday,
    examsToday,
    lowStockItems,
    criticalStockItems,
    totalReceivable,
    totalPayable,
    balance,
  }
}

export { createSeedData }
