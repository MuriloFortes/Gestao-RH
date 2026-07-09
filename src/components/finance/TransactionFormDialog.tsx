import { useEffect, useState } from 'react'
import type { Transaction, TransactionStatus, TransactionType } from '@/types'
import { CompanyField } from '@/components/common/CompanyField'
import { useData } from '@/context/DataContext'
import { generateId } from '@/lib/utils'
import { todayISO } from '@/utils/dateUtils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { AttachmentUpload } from '@/components/common/AttachmentUpload'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export interface TransactionFormData {
  companyId: string
  description: string
  type: TransactionType
  value: string
  dueDate: string
  paymentDate: string
  status: TransactionStatus
  supplierOrClient: string
  notes: string
  attachment: string
}

const emptyForm = (companyId: string): TransactionFormData => ({
  companyId,
  description: '',
  type: 'pagar',
  value: '',
  dueDate: todayISO(),
  paymentDate: '',
  status: 'pendente',
  supplierOrClient: '',
  notes: '',
  attachment: '',
})

interface TransactionFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  transaction?: Transaction | null
  showCompanyField?: boolean
  onSave: (transaction: Transaction) => void
}

function transactionToForm(t: Transaction): TransactionFormData {
  return {
    companyId: t.companyId,
    description: t.description,
    type: t.type,
    value: String(t.value),
    dueDate: t.dueDate,
    paymentDate: t.paymentDate ?? '',
    status: t.status,
    supplierOrClient: t.supplierOrClient,
    notes: t.notes ?? '',
    attachment: t.attachment ?? '',
  }
}

export function TransactionFormDialog({
  open,
  onOpenChange,
  transaction,
  showCompanyField,
  onSave,
}: TransactionFormDialogProps) {
  const { resolveCompanyId } = useData()
  const [form, setForm] = useState<TransactionFormData>(emptyForm(''))
  const [errors, setErrors] = useState<Partial<Record<keyof TransactionFormData, string>>>({})

  useEffect(() => {
    if (open) {
      setForm(
        transaction ? transactionToForm(transaction) : emptyForm(resolveCompanyId()),
      )
      setErrors({})
    }
  }, [open, transaction, resolveCompanyId])

  const validate = (): boolean => {
    const next: Partial<Record<keyof TransactionFormData, string>> = {}
    if (!form.description.trim()) next.description = 'Descrição obrigatória'
    const value = parseFloat(form.value.replace(',', '.'))
    if (Number.isNaN(value) || value <= 0) next.value = 'Valor deve ser maior que zero'
    if (!form.dueDate) next.dueDate = 'Data de vencimento obrigatória'
    if (!form.supplierOrClient.trim()) next.supplierOrClient = 'Fornecedor/Cliente obrigatório'
    if (form.status === 'pago' && !form.paymentDate) {
      next.paymentDate = 'Informe a data de pagamento'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const value = parseFloat(form.value.replace(',', '.'))
    const saved: Transaction = {
      id: transaction?.id ?? generateId(),
      companyId: form.companyId,
      description: form.description.trim(),
      type: form.type,
      value,
      dueDate: form.dueDate,
      paymentDate: form.paymentDate || undefined,
      status: form.paymentDate ? 'pago' : form.status,
      supplierOrClient: form.supplierOrClient.trim(),
      notes: form.notes.trim() || undefined,
      attachment: form.attachment || undefined,
      createdAt: transaction?.createdAt ?? new Date().toISOString(),
    }

    onSave(saved)
    onOpenChange(false)
  }

  const update = (field: keyof TransactionFormData, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'paymentDate' && value) next.status = 'pago'
      if (field === 'status' && value === 'pendente') next.paymentDate = ''
      return next
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{transaction ? 'Editar transação' : 'Nova transação'}</DialogTitle>
          <DialogDescription>
            Preencha os dados da conta a pagar ou receber.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <CompanyField
            value={form.companyId}
            onChange={(v) => update('companyId', v)}
            showCompanyField={showCompanyField}
            required
          />

          <div className="space-y-2">
            <Label htmlFor="type">Tipo</Label>
            <Select value={form.type} onValueChange={(v) => update('type', v)}>
              <SelectTrigger id="type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pagar">Pagar</SelectItem>
                <SelectItem value="receber">Receber</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrição</Label>
            <Input
              id="description"
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              placeholder="Ex: Aluguel, Serviço mensal..."
            />
            {errors.description && <p className="text-xs text-destructive">{errors.description}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="value">Valor (R$)</Label>
              <Input
                id="value"
                type="number"
                step="0.01"
                min="0"
                value={form.value}
                onChange={(e) => update('value', e.target.value)}
              />
              {errors.value && <p className="text-xs text-destructive">{errors.value}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select value={form.status} onValueChange={(v) => update('status', v)}>
                <SelectTrigger id="status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pendente">Pendente</SelectItem>
                  <SelectItem value="pago">Pago</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="supplier">Fornecedor / Cliente</Label>
            <Input
              id="supplier"
              value={form.supplierOrClient}
              onChange={(e) => update('supplierOrClient', e.target.value)}
            />
            {errors.supplierOrClient && (
              <p className="text-xs text-destructive">{errors.supplierOrClient}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="dueDate">Vencimento</Label>
              <Input
                id="dueDate"
                type="date"
                value={form.dueDate}
                onChange={(e) => update('dueDate', e.target.value)}
              />
              {errors.dueDate && <p className="text-xs text-destructive">{errors.dueDate}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="paymentDate">Data pagamento</Label>
              <Input
                id="paymentDate"
                type="date"
                value={form.paymentDate}
                onChange={(e) => update('paymentDate', e.target.value)}
              />
              {errors.paymentDate && (
                <p className="text-xs text-destructive">{errors.paymentDate}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Anexo</Label>
            <AttachmentUpload
              value={form.attachment}
              onChange={(v) => update('attachment', v ?? '')}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Observações</Label>
            <Textarea
              id="notes"
              value={form.notes}
              onChange={(e) => update('notes', e.target.value)}
              rows={2}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">{transaction ? 'Salvar' : 'Adicionar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
