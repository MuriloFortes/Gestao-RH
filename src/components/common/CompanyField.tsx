import type { Company } from '@/types'
import { useData } from '@/context/DataContext'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'

interface CompanyFieldProps {
  value: string
  onChange: (companyId: string) => void
  label?: string
  required?: boolean
  showCompanyField?: boolean
}

/** Seletor de empresa para formulários (quando filtro global = "todas") */
export function CompanyField({
  value,
  onChange,
  label = 'Empresa',
  required,
  showCompanyField,
}: CompanyFieldProps) {
  const { data, companyFilter } = useData()
  const active = data.companies.filter((c) => c.active)

  const visible = showCompanyField ?? companyFilter === 'all'
  if (!visible) return null

  return (
    <div className="space-y-2">
      <Label>
        {label}
        {required && ' *'}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder="Selecione a empresa..." />
        </SelectTrigger>
        <SelectContent>
          {active.map((c: Company) => (
            <SelectItem key={c.id} value={c.id}>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                {c.name}
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
