import { useEffect, useState } from 'react'
import type { PurchaseCategory, PurchaseNeed, PurchaseStatus } from '@/types'
import { CompanyField } from '@/components/common/CompanyField'
import { useData } from '@/context/DataContext'
import { generateId } from '@/lib/utils'
import { todayISO } from '@/utils/dateUtils'
import { CATEGORY_LABELS, COMMON_UNITS } from '@/services/purchaseService'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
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

export interface PurchaseNeedFormData {
  companyId: string
  productName: string
  category: PurchaseCategory
  quantity: string
  unit: string
  status: PurchaseStatus
  notes: string
}

const emptyForm = (companyId: string): PurchaseNeedFormData => ({
  companyId,
  productName: '',
  category: 'insumo',
  quantity: '1',
  unit: 'Unidade',
  status: 'nao_comprado',
  notes: '',
})

interface PurchaseNeedFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item?: PurchaseNeed | null
  showCompanyField?: boolean
  onSave: (item: PurchaseNeed) => void
}

function toForm(item: PurchaseNeed): PurchaseNeedFormData {
  return {
    companyId: item.companyId,
    productName: item.productName,
    category: item.category,
    quantity: String(item.quantity),
    unit: item.unit,
    status: item.status,
    notes: item.notes ?? '',
  }
}

export function PurchaseNeedFormDialog({
  open,
  onOpenChange,
  item,
  showCompanyField,
  onSave,
}: PurchaseNeedFormDialogProps) {
  const { resolveCompanyId } = useData()
  const [form, setForm] = useState<PurchaseNeedFormData>(emptyForm(''))
  const [errors, setErrors] = useState<Partial<Record<keyof PurchaseNeedFormData, string>>>({})

  useEffect(() => {
    if (open) {
      setForm(item ? toForm(item) : emptyForm(resolveCompanyId()))
      setErrors({})
    }
  }, [open, item, resolveCompanyId])

  const validate = () => {
    const next: Partial<Record<keyof PurchaseNeedFormData, string>> = {}
    if (!form.productName.trim()) next.productName = 'Nome obrigatório'
    const qty = parseFloat(form.quantity)
    if (Number.isNaN(qty) || qty <= 0) next.quantity = 'Quantidade inválida'
    if (!form.unit.trim()) next.unit = 'Unidade obrigatória'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    onSave({
      id: item?.id ?? generateId(),
      companyId: form.companyId,
      productName: form.productName.trim(),
      category: form.category,
      quantity: parseFloat(form.quantity),
      unit: form.unit.trim(),
      status: form.status,
      notes: form.notes.trim() || undefined,
      createdAt: item?.createdAt ?? todayISO(),
    })
    onOpenChange(false)
  }

  const update = (field: keyof PurchaseNeedFormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{item ? 'Editar necessidade' : 'Nova necessidade de compra'}</DialogTitle>
          <DialogDescription>Cadastre insumos, materiais ou itens de escritório.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <CompanyField
            value={form.companyId}
            onChange={(v) => update('companyId', v)}
            showCompanyField={showCompanyField}
            required
          />

          <div className="space-y-2">
            <Label htmlFor="productName">Produto / Material</Label>
            <Input
              id="productName"
              value={form.productName}
              onChange={(e) => update('productName', e.target.value)}
              placeholder="Ex: Papel A4, Toner..."
            />
            {errors.productName && <p className="text-xs text-destructive">{errors.productName}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={form.category} onValueChange={(v) => update('category', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(CATEGORY_LABELS) as PurchaseCategory[]).map((key) => (
                    <SelectItem key={key} value={key}>
                      {CATEGORY_LABELS[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => update('status', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nao_comprado">Não comprado</SelectItem>
                  <SelectItem value="em_cotacao">Em cotação</SelectItem>
                  <SelectItem value="comprado">Comprado</SelectItem>
                  <SelectItem value="entregue">Entregue</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantidade</Label>
              <Input
                id="quantity"
                type="number"
                min="0.01"
                step="any"
                value={form.quantity}
                onChange={(e) => update('quantity', e.target.value)}
              />
              {errors.quantity && <p className="text-xs text-destructive">{errors.quantity}</p>}
            </div>
            <div className="space-y-2">
              <Label>Unidade</Label>
              <Select value={form.unit} onValueChange={(v) => update('unit', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_UNITS.map((u) => (
                    <SelectItem key={u} value={u}>
                      {u}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
            <Button type="submit">{item ? 'Salvar' : 'Adicionar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
