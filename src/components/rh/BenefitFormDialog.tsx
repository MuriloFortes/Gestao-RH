import { useEffect, useState } from 'react'
import type { Benefit, BenefitStatus, Employee } from '@/types'
import { CompanyField } from '@/components/common/CompanyField'
import { useData } from '@/context/DataContext'
import { generateId } from '@/lib/utils'
import { todayISO } from '@/utils/dateUtils'
import { BENEFIT_TYPE_OPTIONS } from '@/services/rhService'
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

interface BenefitFormData {
  companyId: string
  employeeId: string
  type: string
  customType: string
  valueOrDescription: string
  inclusionDate: string
  exclusionDate: string
  status: BenefitStatus
  notes: string
}

const emptyForm = (companyId: string): BenefitFormData => ({
  companyId,
  employeeId: '',
  type: BENEFIT_TYPE_OPTIONS[0],
  customType: '',
  valueOrDescription: '',
  inclusionDate: todayISO(),
  exclusionDate: '',
  status: 'ativo',
  notes: '',
})

interface BenefitFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  benefit?: Benefit | null
  employees: Employee[]
  defaultEmployeeId?: string
  showCompanyField?: boolean
  onSave: (benefit: Benefit) => void
}

function toForm(benefit: Benefit): BenefitFormData {
  const isCustom = !BENEFIT_TYPE_OPTIONS.includes(benefit.type)
  return {
    companyId: benefit.companyId,
    employeeId: benefit.employeeId,
    type: isCustom ? 'Outros' : benefit.type,
    customType: isCustom ? benefit.type : '',
    valueOrDescription: benefit.valueOrDescription,
    inclusionDate: benefit.inclusionDate,
    exclusionDate: benefit.exclusionDate ?? '',
    status: benefit.status,
    notes: benefit.notes ?? '',
  }
}

export function BenefitFormDialog({
  open,
  onOpenChange,
  benefit,
  employees,
  defaultEmployeeId,
  showCompanyField,
  onSave,
}: BenefitFormDialogProps) {
  const { resolveCompanyId } = useData()
  const [form, setForm] = useState<BenefitFormData>(emptyForm(''))
  const [errors, setErrors] = useState<Partial<Record<keyof BenefitFormData, string>>>({})

  useEffect(() => {
    if (open) {
      if (benefit) {
        setForm(toForm(benefit))
      } else {
        const emp = employees.find((e) => e.id === defaultEmployeeId) ?? employees[0]
        setForm({
          ...emptyForm(emp?.companyId ?? resolveCompanyId()),
          employeeId: defaultEmployeeId ?? employees[0]?.id ?? '',
          inclusionDate: todayISO(),
        })
      }
      setErrors({})
    }
  }, [open, benefit, defaultEmployeeId, employees, resolveCompanyId])

  const update = (field: keyof BenefitFormData, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'employeeId') {
        const emp = employees.find((e) => e.id === value)
        if (emp) next.companyId = emp.companyId
      }
      if (field === 'status' && value === 'inativo' && !next.exclusionDate) {
        next.exclusionDate = todayISO()
      }
      if (field === 'status' && value === 'ativo') {
        next.exclusionDate = ''
      }
      return next
    })
  }

  const validate = () => {
    const next: Partial<Record<keyof BenefitFormData, string>> = {}
    if (!form.employeeId) next.employeeId = 'Selecione um colaborador'
    const benefitType = form.type === 'Outros' ? form.customType.trim() : form.type
    if (!benefitType) next.type = 'Tipo de benefício obrigatório'
    if (!form.valueOrDescription.trim()) next.valueOrDescription = 'Valor/descrição obrigatório'
    if (!form.inclusionDate) next.inclusionDate = 'Data de inclusão obrigatória'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    const benefitType = form.type === 'Outros' ? form.customType.trim() : form.type

    onSave({
      id: benefit?.id ?? generateId(),
      companyId: form.companyId,
      employeeId: form.employeeId,
      type: benefitType,
      valueOrDescription: form.valueOrDescription.trim(),
      inclusionDate: form.inclusionDate,
      exclusionDate: form.exclusionDate || undefined,
      status: form.exclusionDate ? 'inativo' : form.status,
      notes: form.notes.trim() || undefined,
    })
    onOpenChange(false)
  }

  const activeEmployees = employees.filter((e) => e.status === 'ativo')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{benefit ? 'Editar benefício' : 'Novo benefício'}</DialogTitle>
          <DialogDescription>Vincule benefícios aos colaboradores.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <CompanyField
            value={form.companyId}
            onChange={(v) => update('companyId', v)}
            showCompanyField={showCompanyField}
            required
          />

          <div className="space-y-2">
            <Label>Colaborador</Label>
            <Select value={form.employeeId} onValueChange={(v) => update('employeeId', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {activeEmployees.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name} — {e.role}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.employeeId && <p className="text-xs text-destructive">{errors.employeeId}</p>}
          </div>

          <div className="space-y-2">
            <Label>Tipo de benefício</Label>
            <Select value={form.type} onValueChange={(v) => update('type', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BENEFIT_TYPE_OPTIONS.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.type === 'Outros' && (
              <Input
                placeholder="Descreva o benefício"
                value={form.customType}
                onChange={(e) => update('customType', e.target.value)}
              />
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="value">Valor / Descrição</Label>
            <Input
              id="value"
              value={form.valueOrDescription}
              onChange={(e) => update('valueOrDescription', e.target.value)}
              placeholder="Ex: R$ 35,00/dia, Unimed Enfermaria..."
            />
            {errors.valueOrDescription && (
              <p className="text-xs text-destructive">{errors.valueOrDescription}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="inclusionDate">Inclusão</Label>
              <Input
                id="inclusionDate"
                type="date"
                value={form.inclusionDate}
                onChange={(e) => update('inclusionDate', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="exclusionDate">Exclusão</Label>
              <Input
                id="exclusionDate"
                type="date"
                value={form.exclusionDate}
                onChange={(e) => update('exclusionDate', e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => update('status', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ativo">Ativo</SelectItem>
                <SelectItem value="inativo">Inativo</SelectItem>
              </SelectContent>
            </Select>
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
            <Button type="submit" disabled={activeEmployees.length === 0}>
              {benefit ? 'Salvar' : 'Adicionar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
