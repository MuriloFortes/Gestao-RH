import { useEffect, useState } from 'react'
import type { InventoryItem, StockMovementType } from '@/types'
import { todayISO } from '@/utils/dateUtils'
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

interface StockMovementDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  item: InventoryItem | null
  defaultType?: StockMovementType
  onConfirm: (type: StockMovementType, quantity: number, reason: string, date: string) => void
}

const typeLabels: Record<StockMovementType, string> = {
  entrada: 'Entrada (reposição)',
  saida: 'Saída (consumo)',
  ajuste: 'Ajuste de inventário',
}

export function StockMovementDialog({
  open,
  onOpenChange,
  item,
  defaultType = 'saida',
  onConfirm,
}: StockMovementDialogProps) {
  const [type, setType] = useState<StockMovementType>(defaultType)
  const [quantity, setQuantity] = useState('1')
  const [reason, setReason] = useState('')
  const [date, setDate] = useState(todayISO())
  const [error, setError] = useState('')

  useEffect(() => {
    if (open && item) {
      setType(defaultType)
      setQuantity('1')
      setReason('')
      setDate(todayISO())
      setError('')
    }
  }, [open, item, defaultType])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const qty = parseFloat(quantity)
    if (Number.isNaN(qty) || qty <= 0) {
      setError('Informe uma quantidade válida')
      return
    }
    if (type === 'ajuste' && qty < 0) {
      setError('Quantidade de ajuste não pode ser negativa')
      return
    }
    if (type === 'saida' && item && qty > item.currentQuantity) {
      setError(`Saldo insuficiente (disponível: ${item.currentQuantity})`)
      return
    }
    onConfirm(type, qty, reason.trim(), date)
    onOpenChange(false)
  }

  if (!item) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Movimentar estoque</DialogTitle>
          <DialogDescription>
            {item.name} — saldo atual: {item.currentQuantity} {item.unit}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Tipo de movimentação</Label>
            <Select value={type} onValueChange={(v) => setType(v as StockMovementType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(typeLabels) as StockMovementType[]).map((t) => (
                  <SelectItem key={t} value={t}>
                    {typeLabels[t]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="qty">
                {type === 'ajuste' ? 'Nova quantidade' : 'Quantidade'}
              </Label>
              <Input
                id="qty"
                type="number"
                min="0"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="movDate">Data</Label>
              <Input
                id="movDate"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reason">Motivo / Observação</Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex: Consumo mensal, compra NF 1234..."
              rows={2}
            />
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">Confirmar</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
