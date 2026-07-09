import { Building2 } from 'lucide-react'
import { MobileMenuButton } from './Sidebar'
import { NotificationBell } from '../NotificationBell'
import { Badge } from '@/components/ui/badge'
import { useData } from '@/context/DataContext'
import { loadAppearance } from '@/services/appearanceService'
import { useNavigate } from '@/context/NavigationContext'

interface HeaderProps {
  onMenuClick: () => void
}

export function Header({ onMenuClick }: HeaderProps) {
  const { companyFilter, getCompanyName } = useData()
  const appearance = loadAppearance()
  const navigate = useNavigate()

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/80 lg:px-6">
      <div className="flex items-center gap-3">
        <MobileMenuButton onClick={onMenuClick} />
        <button type="button" onClick={() => navigate('dashboard')} className="hidden cursor-pointer items-center gap-2 sm:flex">
          <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-md bg-primary/10 text-primary">
            {appearance.logo ? (
              <img src={appearance.logo} alt="Logo" className="h-full w-full object-cover" />
            ) : (
              <Building2 className="h-4 w-4" />
            )}
          </div>
          <div className="text-left">
            <h1 className="text-sm font-semibold leading-none">Gestão Integrada</h1>
            <p className="text-xs text-muted-foreground">
              {companyFilter === 'all' ? 'Todas as empresas' : getCompanyName(companyFilter)}
            </p>
          </div>
        </button>
      </div>

      <div className="flex items-center gap-2">
        <Badge variant="secondary" className="hidden sm:inline-flex">
          Local · Offline
        </Badge>
        <NotificationBell />
      </div>
    </header>
  )
}
