import type {
  Benefit,
  BenefitHistoryEntry,
  Employee,
  Exam,
  ExamStatus,
  ExamType,
} from '@/types'
import { generateId } from '@/lib/utils'
import { addDays, format, parseISO } from 'date-fns'
import { todayISO } from '@/utils/dateUtils'

export const EXAM_TYPE_LABELS: Record<ExamType, string> = {
  admissional: 'Admissional',
  demissional: 'Demissional',
  periodico: 'Periódico',
  retorno: 'Retorno ao trabalho',
  mudanca_funcao: 'Mudança de função',
}

export const EXAM_STATUS_LABELS: Record<ExamStatus, string> = {
  agendado: 'Agendado',
  realizado: 'Realizado',
  pendente: 'Pendente',
  cancelado: 'Cancelado',
}

export const BENEFIT_TYPE_OPTIONS = [
  'Vale refeição',
  'Vale transporte',
  'Vale alimentação',
  'Plano saúde',
  'Plano dental',
  'Seguro de vida',
  'Auxílio home office',
  'Gympass / Academia',
  'Day off aniversário',
  'Outros',
]

export function getEmployeeName(employees: Employee[], id: string): string {
  return employees.find((e) => e.id === id)?.name ?? 'Colaborador removido'
}

export function getActiveEmployees(employees: Employee[]): Employee[] {
  return employees.filter((e) => e.status === 'ativo')
}

export function getBenefitsForEmployee(benefits: Benefit[], employeeId: string): Benefit[] {
  return benefits.filter((b) => b.employeeId === employeeId)
}

export function getActiveBenefits(benefits: Benefit[]): Benefit[] {
  return benefits.filter((b) => b.status === 'ativo')
}

export function createBenefitHistoryEntry(
  benefitId: string,
  action: string,
  details: string,
): BenefitHistoryEntry {
  return {
    id: generateId(),
    benefitId,
    action,
    timestamp: new Date().toISOString(),
    details,
  }
}

export function logBenefitChange(
  history: BenefitHistoryEntry[],
  benefitId: string,
  action: string,
  details: string,
): BenefitHistoryEntry[] {
  return [createBenefitHistoryEntry(benefitId, action, details), ...history]
}

export function getUpcomingExams(exams: Exam[], days = 30): Exam[] {
  const today = todayISO()
  const end = format(addDays(parseISO(today), days), 'yyyy-MM-dd')
  return exams
    .filter(
      (e) =>
        (e.status === 'agendado' || e.status === 'pendente') &&
        e.scheduledDate >= today &&
        e.scheduledDate <= end,
    )
    .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
}

export function getExamsToday(exams: Exam[]): Exam[] {
  const today = todayISO()
  return exams.filter(
    (e) => e.scheduledDate === today && (e.status === 'agendado' || e.status === 'pendente'),
  )
}

export function getBenefitStats(employees: Employee[], benefits: Benefit[]) {
  const activeEmployees = getActiveEmployees(employees)
  const activeBenefits = getActiveBenefits(benefits)
  return {
    totalEmployees: employees.length,
    activeEmployees: activeEmployees.length,
    totalBenefits: benefits.length,
    activeBenefits: activeBenefits.length,
    inactiveBenefits: benefits.length - activeBenefits.length,
  }
}

export function getExamStats(exams: Exam[]) {
  const today = todayISO()
  return {
    total: exams.length,
    today: getExamsToday(exams).length,
    upcoming30: getUpcomingExams(exams, 30).length,
    pending: exams.filter((e) => e.status === 'agendado' || e.status === 'pendente').length,
    completed: exams.filter((e) => e.status === 'realizado').length,
    overdue: exams.filter(
      (e) =>
        (e.status === 'agendado' || e.status === 'pendente') && e.scheduledDate < today,
    ).length,
  }
}
