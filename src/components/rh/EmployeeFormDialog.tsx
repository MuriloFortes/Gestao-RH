import { useEffect, useRef, useState } from 'react'
import type { Employee, EmployeeStatus } from '@/types'
import { CompanyField } from '@/components/common/CompanyField'
import { useData } from '@/context/DataContext'
import { generateId } from '@/lib/utils'
import { todayISO } from '@/utils/dateUtils'
import { isValidEmail } from '@/utils/validators'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Camera, Trash2, Upload } from 'lucide-react'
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

const MAX_PHOTO_SIZE = 2 * 1024 * 1024 // 2MB

interface EmployeeFormData {
  companyId: string
  name: string
  role: string
  admissionDate: string
  email: string
  status: EmployeeStatus
  photo: string
}

const emptyForm = (companyId: string): EmployeeFormData => ({
  companyId,
  name: '',
  role: '',
  admissionDate: todayISO(),
  email: '',
  status: 'ativo',
  photo: '',
})

interface EmployeeFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  employee?: Employee | null
  showCompanyField?: boolean
  onSave: (employee: Employee) => void
}

function toForm(employee: Employee): EmployeeFormData {
  return {
    companyId: employee.companyId,
    name: employee.name,
    role: employee.role,
    admissionDate: employee.admissionDate,
    email: employee.email ?? '',
    status: employee.status,
    photo: employee.photo ?? '',
  }
}

export function EmployeeFormDialog({
  open,
  onOpenChange,
  employee,
  showCompanyField,
  onSave,
}: EmployeeFormDialogProps) {
  const { resolveCompanyId } = useData()
  const [form, setForm] = useState<EmployeeFormData>(emptyForm(''))
  const [errors, setErrors] = useState<Partial<Record<keyof EmployeeFormData, string>>>({})
  const [photoError, setPhotoError] = useState('')
  const photoInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setForm(employee ? toForm(employee) : emptyForm(resolveCompanyId()))
      setErrors({})
      setPhotoError('')
    }
  }, [open, employee, resolveCompanyId])

  useEffect(() => {
    if (open) {
      setForm(employee ? toForm(employee) : emptyForm(resolveCompanyId()))
      setErrors({})
    }
  }, [open, employee, resolveCompanyId])

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Formato permitido: JPG, PNG, WebP')
      return
    }
    if (file.size > MAX_PHOTO_SIZE) {
      setPhotoError('Foto deve ter no máximo 2MB')
      return
    }
    setPhotoError('')
    const reader = new FileReader()
    reader.onload = () => update('photo', reader.result as string)
    reader.readAsDataURL(file)
  }

  const removePhoto = () => {
    update('photo', '')
    setPhotoError('')
    if (photoInputRef.current) photoInputRef.current.value = ''
  }

  const update = (field: keyof EmployeeFormData, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const validate = () => {
    const next: Partial<Record<keyof EmployeeFormData, string>> = {}
    if (!form.name.trim()) next.name = 'Nome obrigatório'
    if (!form.role.trim()) next.role = 'Cargo obrigatório'
    if (!form.admissionDate) next.admissionDate = 'Data de admissão obrigatória'
    if (form.email && !isValidEmail(form.email)) next.email = 'E-mail inválido'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    onSave({
      id: employee?.id ?? generateId(),
      companyId: form.companyId,
      name: form.name.trim(),
      role: form.role.trim(),
      admissionDate: form.admissionDate,
      email: form.email.trim() || undefined,
      photo: form.photo || undefined,
      status: form.status,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{employee ? 'Editar colaborador' : 'Novo colaborador'}</DialogTitle>
          <DialogDescription>Cadastro básico de colaboradores.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <CompanyField
            value={form.companyId}
            onChange={(v) => update('companyId', v)}
            showCompanyField={showCompanyField}
            required
          />

          <div className="space-y-2">
            <Label htmlFor="name">Nome completo</Label>
            <Input id="name" value={form.name} onChange={(e) => update('name', e.target.value)} />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Cargo</Label>
            <Input id="role" value={form.role} onChange={(e) => update('role', e.target.value)} />
            {errors.role && <p className="text-xs text-destructive">{errors.role}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="admissionDate">Admissão</Label>
              <Input
                id="admissionDate"
                type="date"
                value={form.admissionDate}
                onChange={(e) => update('admissionDate', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Situação</Label>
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
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">E-mail (opcional)</Label>
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
            />
            {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
          </div>

          <div className="space-y-2">
            <Label>Foto (opcional)</Label>
            <div className="flex items-center gap-4">
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
                {form.photo ? (
                  <img src={form.photo} alt="Preview" className="h-full w-full object-cover" />
                ) : (
                  <Camera className="h-6 w-6 text-muted-foreground" />
                )}
              </div>
              <div className="flex flex-col gap-2">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhoto}
                  className="hidden"
                  id="photo-upload"
                />
                <Button type="button" variant="outline" size="sm" onClick={() => photoInputRef.current?.click()}>
                  <Upload className="h-3 w-3" />
                  {form.photo ? 'Trocar foto' : 'Adicionar foto'}
                </Button>
                {form.photo && (
                  <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={removePhoto}>
                    <Trash2 className="h-3 w-3" />
                    Remover
                  </Button>
                )}
              </div>
            </div>
            {photoError && <p className="text-xs text-destructive">{photoError}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">{employee ? 'Salvar' : 'Adicionar'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
