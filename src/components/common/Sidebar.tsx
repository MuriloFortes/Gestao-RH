import {
  LayoutDashboard,
  Wallet,
  ShoppingCart,
  Warehouse,
  Users,
  Stethoscope,
  Clock,
  Calendar,
  Settings,
  Building2,
  Menu,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { NavItem } from '@/types'
import { Button } from '@/components/ui/button'
import { CompanySelector } from '@/components/common/CompanySelector'
import { ThemeToggle } from '@/components/common/ThemeToggle'
import { loadAppearance } from '@/services/appearanceService'

interface SidebarProps {
  active: NavItem
  onNavigate: (item: NavItem) => void
  mobileOpen: boolean
  onMobileClose: () => void
}

const navItems: { id: NavItem; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'finance', label: 'Contas (Pagar/Receber)', icon: Wallet },
  { id: 'purchases', label: 'Compras e Fornecedores', icon: ShoppingCart },
  { id: 'inventory', label: 'Estoque de Insumos', icon: Warehouse },
  { id: 'rh-benefits', label: 'RH - Benefícios', icon: Users },
  { id: 'rh-exams', label: 'RH - Exames', icon: Stethoscope },
  { id: 'time-tracking', label: 'Controle de Ponto', icon: Clock },
  { id: 'calendar', label: 'Calendário', icon: Calendar },
  { id: 'settings', label: 'Configurações', icon: Settings },
]

export function Sidebar({ active, onNavigate, mobileOpen, onMobileClose }: SidebarProps) {
  const appearance = loadAppearance()
  const content = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-6 py-5">
        <button type="button" onClick={() => onNavigate('dashboard')} className="flex cursor-pointer items-center gap-3 text-left">
          <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg bg-primary text-primary-foreground">
            {appearance.logo ? (
              <img src={appearance.logo} alt="Logo" className="h-full w-full object-cover" />
            ) : (
              <Building2 className="h-5 w-5" />
            )}
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-foreground">Gestão Integrada</p>
            <p className="text-xs text-muted-foreground">Financeiro · Compras · Estoque · RH</p>
          </div>
        </button>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto lg:hidden"
          onClick={onMobileClose}
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </Button>
      </div>

      <div className="border-b border-border px-4 py-3">
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">EMPRESA</p>
        <CompanySelector />
      </div>

      <nav className="flex-1 space-y-1 p-4">
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              onNavigate(id)
              onMobileClose()
            }}
            className={cn(
              'flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              active === id
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate text-left">{label}</span>
          </button>
        ))}
      </nav>

      <div className="border-t border-border p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground">Sistema de Gestão Integrada v1.0 - Concreto TI© 2026</p>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </div>
  )

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onMobileClose}
          aria-hidden
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-72 border-r border-border bg-card transition-transform lg:static lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {content}
      </aside>
    </>
  )
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon" className="lg:hidden" onClick={onClick} aria-label="Abrir menu">
      <Menu className="h-5 w-5" />
    </Button>
  )
}
