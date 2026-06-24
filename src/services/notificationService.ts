import type { AppNotification } from '@/types'
import { toast } from 'sonner'

export function showStartupToasts(notifications: AppNotification[]): void {
  const unread = notifications.filter((n) => !n.read && !n.ignored)

  if (unread.length === 0) {
    toast.success('Sistema carregado', {
      description: 'Nenhum alerta pendente no momento.',
    })
    return
  }

  const overdue = unread.filter(
    (n) => n.type === 'pagamento_vencido' || n.type === 'recebimento_vencido',
  )
  const deliveries = unread.filter((n) => n.type === 'entrega_hoje')
  const exams = unread.filter((n) => n.type === 'exame_hoje')
  const quotes = unread.filter((n) => n.type === 'cotacao_vencendo')
  const stock = unread.filter((n) => n.type === 'estoque_baixo')

  if (overdue.length > 0) {
    toast.error(`${overdue.length} conta(s) vencida(s)`, {
      description: 'Verifique o módulo de Contas.',
    })
  }

  if (deliveries.length > 0) {
    toast.info(`${deliveries.length} entrega(s) para hoje`, {
      description: 'Confira Compras e Fornecedores.',
    })
  }

  if (exams.length > 0) {
    toast.warning(`${exams.length} exame(s) agendado(s) para hoje`, {
      description: 'Confira RH - Exames.',
    })
  }

  if (quotes.length > 0) {
    toast.warning(`${quotes.length} cotação(ões) vencendo`, {
      description: 'Revise as cotações em Compras.',
    })
  }

  if (stock.length > 0) {
    toast.warning(`${stock.length} alerta(s) de estoque`, {
      description: 'Confira Estoque de Insumos.',
    })
  }
}

export function notifySuccess(message: string, description?: string): void {
  toast.success(message, { description })
}

export function notifyError(message: string, description?: string): void {
  toast.error(message, { description })
}

export function notifyInfo(message: string, description?: string): void {
  toast.info(message, { description })
}
