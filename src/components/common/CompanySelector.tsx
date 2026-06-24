import { Building2 } from 'lucide-react'
import { useData } from '@/context/DataContext'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

export function CompanySelector() {
  const { companyFilter, setCompanyFilter, data } = useData()
  const activeCompanies = data.companies.filter((c) => c.active)

  return (
    <Select value={companyFilter} onValueChange={setCompanyFilter}>
      <SelectTrigger className="h-9 w-[160px] border-border bg-card text-xs sm:w-[200px] sm:text-sm">
        <div className="flex items-center gap-2 truncate">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <SelectValue placeholder="Empresa" />
        </div>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">
          <span className="font-medium">Todas as empresas</span>
        </SelectItem>
        {activeCompanies.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: c.color }}
              />
              <span className="truncate">{c.name}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

interface CompanyBadgeProps {
  companyId: string
  className?: string
}

export function CompanyBadge({ companyId, className }: CompanyBadgeProps) {
  const { getCompanyName, getCompanyColor, showCompanyBadge } = useData()
  if (!showCompanyBadge) return null

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium',
        className,
      )}
      style={{
        backgroundColor: `${getCompanyColor(companyId)}18`,
        color: getCompanyColor(companyId),
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: getCompanyColor(companyId) }}
      />
      {getCompanyName(companyId)}
    </span>
  )
}
