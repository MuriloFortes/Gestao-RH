import { createContext, useContext, useCallback, type ReactNode } from 'react'
import type { NavItem } from '@/types'

interface NavigationContextValue {
  navigate: (item: NavItem) => void
}

const NavigationContext = createContext<NavigationContextValue | null>(null)

export function NavigationProvider({
  children,
  onNavigate,
}: {
  children: ReactNode
  onNavigate: (item: NavItem) => void
}) {
  const navigate = useCallback(
    (item: NavItem) => onNavigate(item),
    [onNavigate],
  )

  return (
    <NavigationContext.Provider value={{ navigate }}>
      {children}
    </NavigationContext.Provider>
  )
}

export function useNavigate() {
  const ctx = useContext(NavigationContext)
  if (!ctx) throw new Error('useNavigate must be used within NavigationProvider')
  return ctx.navigate
}
