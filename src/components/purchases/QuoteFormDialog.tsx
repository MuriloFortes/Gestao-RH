import { useEffect, useState } from 'react'
import { addDays, format } from 'date-fns'
import type { DeliveryStatus, PurchaseNeed, Quote } from '@/types'
import { CompanyField } from '@/components/common/CompanyField'
import { useData } from '@/context/DataContext'
import { generateId } from '@/lib/utils'
import { todayISO } from '@/utils/dateUtils'
import { computeExpectedDeliveryDate } from '@/services/purchaseService'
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

export interface QuoteFormData {
  companyId: string
  productId: string
  supplier: string
  unitPrice: string
  quotedQuantity: string
  deliveryDays: string
  quoteDate: string
  validityDate: string
  expectedDeliveryDate: string
  deliveryStatus: DeliveryStatus
  notes: string
}

const emptyForm = (companyId: string): QuoteFormData => ({
  companyId,
  productId: '',
  supplier: '',
  unitPrice: '',
  quotedQuantity: '1',
  deliveryDays: '7',
  quoteDate: todayISO(),
  validityDate: format(addDays(new Date(), 15), 'yyyy-MM-dd'),
  expectedDeliveryDate: '',
  deliveryStatus: 'prevista',
  notes: '',
})

interface QuoteFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  quote?: Quote | null
  products: PurchaseNeed[]
  defaultProductId?: string
  supplierSuggestions?: string[]
  showCompanyField?: boolean
  onSave: (quote: Quote) => void
}

function toForm(quote: Quote): QuoteFormData {
  return {
    companyId: quote.companyId,
    productId: quote.productId,
    supplier: quote.supplier,
    unitPrice: String(quote.unitPrice),
    quotedQuantity: String(quote.quotedQuantity),
    deliveryDays: String(quote.deliveryDays),
    quoteDate: quote.quoteDate,
    validityDate: quote.validityDate,
    expectedDeliveryDate: quote.expectedDeliveryDate ?? '',
    deliveryStatus: quote.deliveryStatus,
    notes: quote.notes ?? '',
  }
}

export function QuoteFormDialog({
  open,
  onOpenChange,
  quote,
  products,
  defaultProductId,
  supplierSuggestions = [],
  showCompanyField,
  onSave,
}: QuoteFormDialogProps) {
  const { resolveCompanyId } = useData()
  const [form, setForm] = useState<QuoteFormData>(emptyForm(''))
  const [errors, setErrors] = useState<Partial<Record<keyof QuoteFormData, string>>>({})

  useEffect(() => {
    if (open) {
      if (quote) {
        setForm(toForm(quote))
      } else {
        const product = products.find((p) => p.id === defaultProductId) ?? products[0]
        setForm({
          ...emptyForm(product?.companyId ?? resolveCompanyId()),
          productId: defaultProductId ?? products[0]?.id ?? '',
          quoteDate: todayISO(),
          validityDate: format(addDays(new Date(), 15), 'yyyy-MM-dd'),
          quotedQuantity: product ? String(product.quantity) : '1',
        })
      }
      setErrors({})
    }
  }, [open, quote, defaultProductId, products, resolveCompanyId])

  const update = (field: keyof QuoteFormData, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'quoteDate' || field === 'deliveryDays') {
        const days = parseInt(next.deliveryDays, 10)
        if (next.quoteDate && !Number.isNaN(days)) {
          next.expectedDeliveryDate = computeExpectedDeliveryDate(next.quoteDate, days)
        }
      }
      if (field === 'productId' && !quote) {
        const product = products.find((p) => p.id === value)
        if (product) {
          next.quotedQuantity = String(product.quantity)
          next.companyId = product.companyId
        }
      }
      return next
    })
  }

  const validate = () => {
    const next: Partial<Record<keyof QuoteFormData, string>> = {}
    if (!form.productId) next.productId = 'Selecione um produto'
    if (!form.supplier.trim()) next.supplier = 'Fornecedor obrigatório'
    const price = parseFloat(form.unitPrice.replace(',', '.'))
    if (Number.isNaN(price) || price <= 0) next.unitPrice = 'Preço inválido'
    const qty = parseFloat(form.quotedQuantity)
    if (Number.isNaN(qty) || qty <= 0) next.quotedQuantity = 'Quantidade inválida'
    const days = parseInt(form.deliveryDays, 10)
    if (Number.isNaN(days) || days < 0) next.deliveryDays = 'Prazo inválido'
    if (!form.quoteDate) next.quoteDate = 'Data obrigatória'
    if (!form.validityDate) next.validityDate = 'Validade obrigatória'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const deliveryDays = parseInt(form.deliveryDays, 10)
    const expectedDate =
      form.expectedDeliveryDate ||
      computeExpectedDeliveryDate(form.quoteDate, deliveryDays)

    onSave({
      id: quote?.id ?? generateId(),
      companyId: form.companyId,
      productId: form.productId,
      supplier: form.supplier.trim(),
      unitPrice: parseFloat(form.unitPrice.replace(',', '.')),
      quotedQuantity: parseFloat(form.quotedQuantity),
      deliveryDays,
      quoteDate: form.quoteDate,
      validityDate: form.validityDate,
      expectedDeliveryDate: expectedDate,
      deliveryStatus: form.deliveryStatus,
      actualReceiptDate: quote?.actualReceiptDate,
      notes: form.notes.trim() || undefined,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{quote ? 'Editar cotação' : 'Nova cotação'}</DialogTitle>
          <DialogDescription>Associe a cotação a uma necessidade de compra.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <CompanyField
            value={form.companyId}
            onChange={(v) => update('companyId', v)}
            showCompanyField={showCompanyField}
            required
          />

          <div className="space-y-2">
            <Label>Produto</Label>
            <Select value={form.productId} onValueChange={(v) => update('productId', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.productName} ({p.quantity} {p.unit})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.productId && <p className="text-xs text-destructive">{errors.productId}</p>}
            {products.length === 0 && (
              <p className="text-xs text-warning">Cadastre uma necessidade de compra primeiro.</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="supplier">Fornecedor</Label>
            <Input
              id="supplier"
              value={form.supplier}
              onChange={(e) => update('supplier', e.target.value)}
              list="supplier-suggestions"
              placeholder="Nome do fornecedor"
            />
            <datalist id="supplier-suggestions">
              {supplierSuggestions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            {errors.supplier && <p className="text-xs text-destructive">{errors.supplier}</p>}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label htmlFor="unitPrice">Valor unit. (R$)</Label>
              <Input
                id="unitPrice"
                type="number"
                step="0.01"
                min="0"
                value={form.unitPrice}
                onChange={(e) => update('unitPrice', e.target.value)}
              />
              {errors.unitPrice && <p className="text-xs text-destructive">{errors.unitPrice}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="quotedQuantity">Qtd. cotada</Label>
              <Input
                id="quotedQuantity"
                type="number"
                min="0.01"
                step="any"
                value={form.quotedQuantity}
                onChange={(e) => update('quotedQuantity', e.target.value)}
              />
              {errors.quotedQuantity && (
                <p className="text-xs text-destructive">{errors.quotedQuantity}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="deliveryDays">Prazo (dias)</Label>
              <Input
                id="deliveryDays"
                type="number"
                min="0"
                value={form.deliveryDays}
                onChange={(e) => update('deliveryDays', e.target.value)}
              />
              {errors.deliveryDays && (
                <p className="text-xs text-destructive">{errors.deliveryDays}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label htmlFor="quoteDate">Data cotação</Label>
              <Input
                id="quoteDate"
                type="date"
                value={form.quoteDate}
                onChange={(e) => update('quoteDate', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="validityDate">Validade</Label>
              <Input
                id="validityDate"
                type="date"
                value={form.validityDate}
                onChange={(e) => update('validityDate', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expectedDeliveryDate">Entrega prevista</Label>
              <Input
                id="expectedDeliveryDate"
                type="date"
                value={form.expectedDeliveryDate}
                onChange={(e) => update('expectedDeliveryDate', e.target.value)}
              />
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
            <Button type="submit" disabled={products.length === 0}>
              {quote ? 'Salvar' : 'Adicionar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
