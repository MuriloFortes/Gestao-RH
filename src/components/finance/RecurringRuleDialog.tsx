import { useState, useEffect } from 'react'
import { Pencil, Plus, Repeat, Trash2 } from 'lucide-react'
import type { RecurringFrequency, RecurringRule, TransactionType } from '@/types'
import { useScopedData } from '@/context/DataContext'
import { generateId } from '@/lib/utils'
import { formatCurrency } from '@/utils/formatters'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { notifySuccess } from '@/services/notificationService'

const FREQ_LABELS: Record<RecurringFrequency, string> = {
  mensal: 'Mensal',
  semanal: 'Semanal',
  anual: 'Anual',
}

interface RecurringRuleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function RecurringRuleDialog({ open, onOpenChange }: RecurringRuleDialogProps) {
  const { data, scoped, setData, resolveCompanyId } = useScopedData()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<RecurringRule | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  const rules = scoped.recurringRules.filter((r) => r.active)

  const handleSave = (rule: RecurringRule) => {
    const saved = { ...rule, companyId: resolveCompanyId(rule.companyId) }
    const isEdit = data.recurringRules.some((r) => r.id === saved.id)
    setData((prev) => ({
      ...prev,
      recurringRules: isEdit
        ? prev.recurringRules.map((r) => (r.id === saved.id ? saved : r))
        : [...prev.recurringRules, saved],
    }))
    notifySuccess(isEdit ? 'Regra atualizada' : 'Regra adicionada')
  }

  const handleDelete = (id: string) => {
    setData((prev) => ({
      ...prev,
      recurringRules: prev.recurringRules.filter((r) => r.id !== id),
    }))
    notifySuccess('Regra excluída')
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Repeat className="h-5 w-5" />
              Contas Recorrentes
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <Button size="sm" onClick={() => { setEditing(null); setFormOpen(true) }}>
              <Plus className="mr-2 h-4 w-4" />
              Nova regra
            </Button>

            {rules.length === 0 && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nenhuma regra recorrente cadastrada.
              </p>
            )}

            {rules.map((rule) => (
              <Card key={rule.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-base">{rule.description}</CardTitle>
                      <CardDescription>
                        {FREQ_LABELS[rule.frequency]} · dia {rule.dueDay} · {rule.supplierOrClient}
                      </CardDescription>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setEditing(rule); setFormOpen(true) }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteTarget(rule.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pb-3">
                  <div className="flex items-center gap-3 text-sm">
                    <Badge variant={rule.type === 'pagar' ? 'destructive' : 'success'}>
                      {rule.type === 'pagar' ? 'Pagar' : 'Receber'}
                    </Badge>
                    <span className="font-semibold">{formatCurrency(rule.value)}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RecurringRuleForm
        open={formOpen}
        onOpenChange={setFormOpen}
        rule={editing}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={() => setDeleteTarget(null)}
        title="Excluir regra"
        description="Excluir esta regra recorrente?"
        confirmLabel="Excluir"
        onConfirm={() => { if (deleteTarget) handleDelete(deleteTarget) }}
      />
    </>
  )
}

interface FormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  rule: RecurringRule | null
  onSave: (rule: RecurringRule) => void
}

function RecurringRuleForm({ open, onOpenChange, rule, onSave }: FormProps) {
  const { data } = useScopedData()
  const [description, setDescription] = useState('')
  const [type, setType] = useState<TransactionType>('pagar')
  const [value, setValue] = useState('')
  const [dueDay, setDueDay] = useState('1')
  const [frequency, setFrequency] = useState<RecurringFrequency>('mensal')
  const [supplierOrClient, setSupplierOrClient] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (rule) {
      setDescription(rule.description)
      setType(rule.type)
      setValue(String(rule.value))
      setDueDay(String(rule.dueDay))
      setFrequency(rule.frequency)
      setSupplierOrClient(rule.supplierOrClient)
      setNotes(rule.notes ?? '')
    } else {
      setDescription('')
      setType('pagar')
      setValue('')
      setDueDay('1')
      setFrequency('mensal')
      setSupplierOrClient('')
      setNotes('')
    }
  }, [rule, open])

  const handleSubmit = () => {
    if (!description || !value || !dueDay || !supplierOrClient) return
    onSave({
      id: rule?.id ?? generateId(),
      companyId: rule?.companyId ?? '',
      description,
      type,
      value: Number(value),
      dueDay: Number(dueDay),
      frequency,
      supplierOrClient,
      notes: notes || undefined,
      active: true,
      createdAt: rule?.createdAt ?? new Date().toISOString(),
      lastGenerated: rule?.lastGenerated,
    })
    onOpenChange(false)
  }

  const supplierSuggestions = [...new Set(data.transactions.map((t) => t.supplierOrClient))].sort()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{rule ? 'Editar regra' : 'Nova regra recorrente'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Input placeholder="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="flex gap-2">
            <Select value={type} onValueChange={(v) => setType(v as TransactionType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="pagar">Pagar</SelectItem>
                <SelectItem value="receber">Receber</SelectItem>
              </SelectContent>
            </Select>
            <Input type="number" step="0.01" placeholder="Valor" value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <Select value={frequency} onValueChange={(v) => setFrequency(v as RecurringFrequency)}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mensal">Mensal</SelectItem>
                <SelectItem value="semanal">Semanal</SelectItem>
                <SelectItem value="anual">Anual</SelectItem>
              </SelectContent>
            </Select>
            <Input type="number" min={1} max={31} placeholder="Dia" value={dueDay} onChange={(e) => setDueDay(e.target.value)} />
          </div>
          <Input
            placeholder="Fornecedor/Cliente"
            value={supplierOrClient}
            onChange={(e) => setSupplierOrClient(e.target.value)}
            list="supplier-list"
          />
          <datalist id="supplier-list">
            {supplierSuggestions.map((s) => <option key={s} value={s} />)}
          </datalist>
          <Input placeholder="Observações (opcional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSubmit}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
