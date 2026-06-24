import { useEffect, useState } from 'react'
import { Toaster } from 'sonner'
import type { NavItem } from '@/types'
import { DataProvider, useData } from '@/context/DataContext'
import { showStartupToasts } from '@/services/notificationService'
import { Header } from '@/components/common/Header'
import { Sidebar } from '@/components/common/Sidebar'
import { Dashboard } from '@/components/Dashboard'
import { FinanceModule } from '@/components/FinanceModule'
import { PurchasesModule } from '@/components/PurchasesModule'
import { InventoryModule } from '@/components/InventoryModule'
import { RHBenefitsModule } from '@/components/RHBenefitsModule'
import { RHExamsModule } from '@/components/RHExamsModule'
import { SettingsModule } from '@/components/SettingsModule'

function AppContent() {
  const [activeNav, setActiveNav] = useState<NavItem>('dashboard')
  const [mobileOpen, setMobileOpen] = useState(false)
  const { notifications } = useData()

  useEffect(() => {
    showStartupToasts(notifications)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const renderPage = () => {
    switch (activeNav) {
      case 'dashboard':
        return <Dashboard />
      case 'finance':
        return <FinanceModule />
      case 'purchases':
        return <PurchasesModule />
      case 'inventory':
        return <InventoryModule />
      case 'rh-benefits':
        return <RHBenefitsModule />
      case 'rh-exams':
        return <RHExamsModule />
      case 'settings':
        return <SettingsModule />
      default:
        return <Dashboard />
    }
  }

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar
        active={activeNav}
        onNavigate={setActiveNav}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-auto p-4 lg:p-6">{renderPage()}</main>
      </div>

      <Toaster position="top-right" richColors closeButton />
    </div>
  )
}

export default function App() {
  return (
    <DataProvider>
      <AppContent />
    </DataProvider>
  )
}
