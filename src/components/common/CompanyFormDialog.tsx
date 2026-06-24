import type { Company } from '@/types'
import { useEffect, useState } from 'react'
import { COMPANY_COLORS } from '@/services/companyService'
import { todayISO } from '@/utils/dateUtils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface CompanyFormData {
  name: string
  tradeName: string
  cnpj: string
  color: string
  active: boolean
}

const emptyForm: CompanyFormData = {
  name: '',
  tradeName: '',
  cnpj: '',
  color: COMPANY_COLORS[0],
  active: true,
}

interface CompanyFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  company?: Company | null
  onSave: (company: Company) => void
}

export function CompanyFormDialog({ open, onOpenChange, company, onSave }: CompanyFormDialogProps) {
  const [form, setForm] = useState<CompanyFormData>(emptyForm)
  const [errors, setErrors] = useState<Partial<Record<keyof CompanyFormData, string>>>({})

  useEffect(() => {
    if (open) {
      setForm(
        company
          ? {
              name: company.name,
              tradeName: company.tradeName ?? '',
              cnpj: company.cnpj ?? '',
              color: company.color,
              active: company.active,
            }
          : { ...emptyForm, color: COMPANY_COLORS[Math.floor(Math.random() * COMPANY_COLORS.length)] },
      )
      setErrors({})
    }
  }, [open, company])

  const validate = () => {
    const next: Partial<Record<keyof CompanyFormData, string>> = {}
    if (!form.name.trim()) next.name = 'Nome obrigatório'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    onSave({
      id: company?.id ?? crypto.randomUUID(),
      name: form.name.trim(),
      tradeName: form.tradeName.trim() || undefined,
      cnpj: form.cnpj.trim() || undefined,
      color: form.color,
      active: form.active,
      createdAt: company?.createdAt ?? todayISO(),
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{company ? 'Editar empresa' : 'Nova empresa'}</DialogTitle>
          <DialogDescription>Cadastre empresas para separar dados no mesmo sistema.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Nome</Label>
            <Input id="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="tradeName">Razão social / Nome fantasia</Label>
            <Input id="tradeName" value={form.tradeName} onChange={(e) => setForm({ ...form, tradeName: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cnpj">CNPJ (opcional)</Label>
            <Input id="cnpj" value={form.cnpj} onChange={(e) => setForm({ ...form, cnpj: e.target.value })} />
          </div>
          <div className="space-y-2">
            <Label>Cor identificadora</Label>
            <div className="flex flex-wrap gap-2">
              {COMPANY_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className="h-8 w-8 rounded-full border-2 transition-transform hover:scale-110"
                  style={{
                    backgroundColor: color,
                    borderColor: form.color === color ? '#0f172a' : 'transparent',
                  }}
                  onClick={() => setForm({ ...form, color })}
                />
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">{company ? 'Salvar' : 'Adicionar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
