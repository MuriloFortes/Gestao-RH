import { useEffect, useState } from 'react'
import type { Employee, Exam, ExamStatus, ExamType } from '@/types'
import { CompanyField } from '@/components/common/CompanyField'
import { useData } from '@/context/DataContext'
import { generateId } from '@/lib/utils'
import { todayISO } from '@/utils/dateUtils'
import { EXAM_TYPE_LABELS } from '@/services/rhService'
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

interface ExamFormData {
  companyId: string
  employeeId: string
  examType: ExamType
  scheduledDate: string
  completedDate: string
  status: ExamStatus
  clinic: string
  notes: string
  attachment: string
}

const emptyForm = (companyId: string): ExamFormData => ({
  companyId,
  employeeId: '',
  examType: 'periodico',
  scheduledDate: todayISO(),
  completedDate: '',
  status: 'agendado',
  clinic: '',
  notes: '',
  attachment: '',
})

interface ExamFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  exam?: Exam | null
  employees: Employee[]
  defaultEmployeeId?: string
  showCompanyField?: boolean
  onSave: (exam: Exam) => void
}

function toForm(exam: Exam): ExamFormData {
  return {
    companyId: exam.companyId,
    employeeId: exam.employeeId,
    examType: exam.examType,
    scheduledDate: exam.scheduledDate,
    completedDate: exam.completedDate ?? '',
    status: exam.status,
    clinic: exam.clinic,
    notes: exam.notes ?? '',
    attachment: exam.attachment ?? '',
  }
}

export function ExamFormDialog({
  open,
  onOpenChange,
  exam,
  employees,
  defaultEmployeeId,
  showCompanyField,
  onSave,
}: ExamFormDialogProps) {
  const { resolveCompanyId } = useData()
  const [form, setForm] = useState<ExamFormData>(emptyForm(''))
  const [errors, setErrors] = useState<Partial<Record<keyof ExamFormData, string>>>({})

  useEffect(() => {
    if (open) {
      if (exam) {
        setForm(toForm(exam))
      } else {
        const emp = employees.find((e) => e.id === defaultEmployeeId) ?? employees[0]
        setForm({
          ...emptyForm(emp?.companyId ?? resolveCompanyId()),
          employeeId: defaultEmployeeId ?? employees[0]?.id ?? '',
          scheduledDate: todayISO(),
        })
      }
      setErrors({})
    }
  }, [open, exam, defaultEmployeeId, employees, resolveCompanyId])

  const update = (field: keyof ExamFormData, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'employeeId') {
        const emp = employees.find((e) => e.id === value)
        if (emp) next.companyId = emp.companyId
      }
      if (field === 'completedDate' && value) next.status = 'realizado'
      if (field === 'status' && value === 'realizado' && !next.completedDate) {
        next.completedDate = todayISO()
      }
      if (field === 'status' && value !== 'realizado') {
        next.completedDate = value === 'realizado' ? next.completedDate : ''
      }
      return next
    })
  }

  const validate = () => {
    const next: Partial<Record<keyof ExamFormData, string>> = {}
    if (!form.employeeId) next.employeeId = 'Selecione um colaborador'
    if (!form.scheduledDate) next.scheduledDate = 'Data programada obrigatória'
    if (!form.clinic.trim()) next.clinic = 'Clínica/local obrigatório'
    if (form.status === 'realizado' && !form.completedDate) {
      next.completedDate = 'Informe a data de realização'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    onSave({
      id: exam?.id ?? generateId(),
      companyId: form.companyId,
      employeeId: form.employeeId,
      examType: form.examType,
      scheduledDate: form.scheduledDate,
      completedDate: form.completedDate || undefined,
      status: form.completedDate ? 'realizado' : form.status,
      clinic: form.clinic.trim(),
      notes: form.notes.trim() || undefined,
      attachment: form.attachment.trim() || undefined,
    })
    onOpenChange(false)
  }

  const activeEmployees = employees.filter((e) => e.status === 'ativo')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{exam ? 'Editar exame' : 'Novo exame ocupacional'}</DialogTitle>
          <DialogDescription>Controle de exames admissionais, periódicos e demissionais.</DialogDescription>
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
                    {e.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.employeeId && <p className="text-xs text-destructive">{errors.employeeId}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Tipo de exame</Label>
              <Select value={form.examType} onValueChange={(v) => update('examType', v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(EXAM_TYPE_LABELS) as ExamType[]).map((t) => (
                    <SelectItem key={t} value={t}>
                      {EXAM_TYPE_LABELS[t]}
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
                  <SelectItem value="agendado">Agendado</SelectItem>
                  <SelectItem value="pendente">Pendente</SelectItem>
                  <SelectItem value="realizado">Realizado</SelectItem>
                  <SelectItem value="cancelado">Cancelado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="scheduledDate">Data programada</Label>
              <Input
                id="scheduledDate"
                type="date"
                value={form.scheduledDate}
                onChange={(e) => update('scheduledDate', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="completedDate">Data realizado</Label>
              <Input
                id="completedDate"
                type="date"
                value={form.completedDate}
                onChange={(e) => update('completedDate', e.target.value)}
              />
              {errors.completedDate && (
                <p className="text-xs text-destructive">{errors.completedDate}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="clinic">Clínica / Local</Label>
            <Input
              id="clinic"
              value={form.clinic}
              onChange={(e) => update('clinic', e.target.value)}
            />
            {errors.clinic && <p className="text-xs text-destructive">{errors.clinic}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="attachment">Documento anexado (nome ou link)</Label>
            <Input
              id="attachment"
              value={form.attachment}
              onChange={(e) => update('attachment', e.target.value)}
              placeholder="Ex: aso-ana-silva.pdf ou URL"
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
            <Button type="submit" disabled={activeEmployees.length === 0}>
              {exam ? 'Salvar' : 'Adicionar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
