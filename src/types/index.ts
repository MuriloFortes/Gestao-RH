export interface Company {
  id: string
  name: string
  tradeName?: string
  cnpj?: string
  color: string
  active: boolean
  createdAt: string
}

export type TransactionType = 'pagar' | 'receber'
export type TransactionStatus = 'pendente' | 'pago'

export interface Transaction {
  id: string
  companyId: string
  description: string
  type: TransactionType
  value: number
  dueDate: string
  paymentDate?: string
  status: TransactionStatus
  supplierOrClient: string
  notes?: string
  attachment?: string
  createdAt: string
}

export type PurchaseCategory = 'insumo' | 'material' | 'escritorio' | 'outros'
export type PurchaseStatus = 'nao_comprado' | 'em_cotacao' | 'comprado' | 'entregue'

export interface PurchaseNeed {
  id: string
  companyId: string
  productName: string
  category: PurchaseCategory
  quantity: number
  unit: string
  status: PurchaseStatus
  createdAt: string
  notes?: string
  attachment?: string
}

export type DeliveryStatus = 'prevista' | 'recebida' | 'atrasada'

export interface Quote {
  id: string
  companyId: string
  productId: string
  supplier: string
  unitPrice: number
  quotedQuantity: number
  deliveryDays: number
  quoteDate: string
  validityDate: string
  expectedDeliveryDate?: string
  deliveryStatus: DeliveryStatus
  actualReceiptDate?: string
  notes?: string
  attachment?: string
}

export type EmployeeStatus = 'ativo' | 'inativo'

export interface Employee {
  id: string
  companyId: string
  name: string
  role: string
  admissionDate: string
  email?: string
  photo?: string
  status: EmployeeStatus
}

export type BenefitStatus = 'ativo' | 'inativo'

export interface Benefit {
  id: string
  companyId: string
  employeeId: string
  type: 'Vale alimentação' | 'Vale refeição' | 'Vale transporte' | 'Plano saúde' | 'Plano odontológico' | 'Seguro de vida' | 'Participação nos lucros' | 'Bonificação' | string
  valueOrDescription: string
  inclusionDate: string
  exclusionDate?: string
  status: BenefitStatus
  notes?: string
}

export interface BenefitHistoryEntry {
  id: string
  benefitId: string
  action: string
  timestamp: string
  details: string
}

export type ExamType =
  | 'admissional'
  | 'demissional'
  | 'periodico'
  | 'retorno'
  | 'mudanca_funcao'

export type ExamStatus = 'agendado' | 'realizado' | 'pendente' | 'cancelado'

export interface Exam {
  id: string
  companyId: string
  employeeId: string
  examType: ExamType
  scheduledDate: string
  completedDate?: string
  status: ExamStatus
  clinic: string
  notes?: string
  attachment?: string
}

export type NotificationType =
  | 'pagamento_vencido'
  | 'recebimento_vencido'
  | 'entrega_hoje'
  | 'exame_hoje'
  | 'cotacao_vencendo'
  | 'estoque_baixo'
  | 'info'

export interface AppNotification {
  id: string
  type: NotificationType
  title: string
  message: string
  companyId?: string
  createdAt: string
  read: boolean
  ignored: boolean
}

export type TimeRecordEntryType = 'entrada' | 'almoco_saida' | 'almoco_retorno' | 'saida'

export interface TimeRecordEntry {
  type: TimeRecordEntryType
  time: string // HH:mm
}

export interface TimeRecord {
  id: string
  companyId: string
  employeeId: string
  date: string // yyyy-MM-dd
  entries: TimeRecordEntry[]
  totalMinutes: number
  observation?: string
  attachment?: string
  createdAt: string
}

export type InventoryCategory = 'higiene' | 'limpeza' | 'copa' | 'escritorio' | 'outros'
export type StockLevel = 'ok' | 'baixo' | 'critico'

export interface InventoryItem {
  id: string
  companyId: string
  name: string
  category: InventoryCategory
  currentQuantity: number
  minimumQuantity: number
  unit: string
  location?: string
  lastRestockedAt?: string
  notes?: string
  createdAt: string
}

export type StockMovementType = 'entrada' | 'saida' | 'ajuste'

export interface StockMovement {
  id: string
  companyId: string
  itemId: string
  type: StockMovementType
  quantity: number
  previousQuantity: number
  newQuantity: number
  date: string
  reason?: string
  createdAt: string
}

export interface Budget {
  id: string
  companyId: string
  category: string
  month: number
  year: number
  limit: number
}

export type RecurringFrequency = 'mensal' | 'semanal' | 'anual'

export interface RecurringRule {
  id: string
  companyId: string
  description: string
  type: TransactionType
  value: number
  dueDay: number
  frequency: RecurringFrequency
  supplierOrClient: string
  notes?: string
  active: boolean
  createdAt: string
  lastGenerated?: string
}

export interface AppData {
  companies: Company[]
  transactions: Transaction[]
  purchaseNeeds: PurchaseNeed[]
  quotes: Quote[]
  inventoryItems: InventoryItem[]
  stockMovements: StockMovement[]
  employees: Employee[]
  benefits: Benefit[]
  benefitHistory: BenefitHistoryEntry[]
  exams: Exam[]
  recurringRules: RecurringRule[]
  budgets: Budget[]
  timeRecords: TimeRecord[]
  notifications: AppNotification[]
  initialized: boolean
}

export type CalendarEventType = 'pagamento' | 'recebimento' | 'exame' | 'entrega' | 'cotacao' | 'movimento_estoque' | 'vencimento_beneficio'

export interface CalendarEvent {
  id: string
  date: string
  type: CalendarEventType
  title: string
  description: string
  status: string
  entityId: string
  companyId?: string
}

export type NavItem =
  | 'dashboard'
  | 'finance'
  | 'purchases'
  | 'inventory'
  | 'rh-benefits'
  | 'rh-exams'
  | 'time-tracking'
  | 'calendar'
  | 'settings'

/** Entidade com vínculo a empresa — usado em filtros genéricos */
export interface CompanyScoped {
  companyId: string
}
