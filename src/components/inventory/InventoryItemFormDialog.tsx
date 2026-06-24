import { useEffect, useState } from 'react'
import type { InventoryCategory, InventoryItem } from '@/types'
import { CompanyField } from '@/components/common/CompanyField'
import { useData } from '@/context/DataContext'
import { generateId } from '@/lib/utils'
import { todayISO } from '@/utils/dateUtils'
import { INVENTORY_CATEGORY_LABELS } from '@/services/inventoryService'
import { COMMON_UNITS } from '@/services/purchaseService'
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

export interface InventoryItemFormData {
  companyId: string
  name: string
  category: InventoryCategory
  currentQuantity: string
  minimumQuantity: string
  unit: string
  location: string
  notes: string
}

const emptyForm = (companyId: string): InventoryItemFormData => ({
  companyId,
  name: '',
  category: 'higiene',
  currentQuantity: '0',
  minimumQuantity: '5',
  unit: 'Unidade',
  location: '',
  notes: '',
})

interface InventoryItemFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item?: InventoryItem | null
  showCompanyField?: boolean
  onSave: (item: InventoryItem) => void
}

function toForm(item: InventoryItem): InventoryItemFormData {
  return {
    companyId: item.companyId,
    name: item.name,
    category: item.category,
    currentQuantity: String(item.currentQuantity),
    minimumQuantity: String(item.minimumQuantity),
    unit: item.unit,
    location: item.location ?? '',
    notes: item.notes ?? '',
  }
}

export function InventoryItemFormDialog({
  open,
  onOpenChange,
  item,
  showCompanyField,
  onSave,
}: InventoryItemFormDialogProps) {
  const { resolveCompanyId } = useData()
  const [form, setForm] = useState<InventoryItemFormData>(emptyForm(''))
  const [errors, setErrors] = useState<Partial<Record<keyof InventoryItemFormData, string>>>({})

  useEffect(() => {
    if (open) {
      setForm(item ? toForm(item) : emptyForm(resolveCompanyId()))
      setErrors({})
    }
  }, [open, item, resolveCompanyId])

  const update = (field: keyof InventoryItemFormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const validate = () => {
    const next: Partial<Record<keyof InventoryItemFormData, string>> = {}
    if (!form.name.trim()) next.name = 'Nome obrigatório'
    const current = parseFloat(form.currentQuantity)
    const minimum = parseFloat(form.minimumQuantity)
    if (Number.isNaN(current) || current < 0) next.currentQuantity = 'Quantidade inválida'
    if (Number.isNaN(minimum) || minimum < 0) next.minimumQuantity = 'Mínimo inválido'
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
      name: form.name.trim(),
      category: form.category,
      currentQuantity: parseFloat(form.currentQuantity),
      minimumQuantity: parseFloat(form.minimumQuantity),
      unit: form.unit.trim(),
      location: form.location.trim() || undefined,
      notes: form.notes.trim() || undefined,
      lastRestockedAt: item?.lastRestockedAt,
      createdAt: item?.createdAt ?? todayISO(),
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{item ? 'Editar item' : 'Novo item de estoque'}</DialogTitle>
          <DialogDescription>
            Insumos básicos: higiene, limpeza, copa e escritório.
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
            <Label htmlFor="name">Nome do produto</Label>
            <Input
              id="name"
              value={form.name}
              onChange={(e) => update('name', e.target.value)}
              placeholder="Ex: Papel higiênico, Detergente..."
            />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={form.category} onValueChange={(v) => update('category', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(INVENTORY_CATEGORY_LABELS) as InventoryCategory[]).map((key) => (
                    <SelectItem key={key} value={key}>
                      {INVENTORY_CATEGORY_LABELS[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="currentQuantity">Quantidade atual</Label>
              <Input
                id="currentQuantity"
                type="number"
                min="0"
                step="any"
                value={form.currentQuantity}
                onChange={(e) => update('currentQuantity', e.target.value)}
              />
              {errors.currentQuantity && (
                <p className="text-xs text-destructive">{errors.currentQuantity}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="minimumQuantity">Estoque mínimo</Label>
              <Input
                id="minimumQuantity"
                type="number"
                min="0"
                step="any"
                value={form.minimumQuantity}
                onChange={(e) => update('minimumQuantity', e.target.value)}
              />
              {errors.minimumQuantity && (
                <p className="text-xs text-destructive">{errors.minimumQuantity}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="location">Local / Setor</Label>
            <Input
              id="location"
              value={form.location}
              onChange={(e) => update('location', e.target.value)}
              placeholder="Ex: Banheiros, Copa, Depósito..."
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
            <Button type="submit">{item ? 'Salvar' : 'Adicionar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
