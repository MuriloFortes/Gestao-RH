import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { AppData, AppNotification } from '@/types'
import {
  computeNotifications,
  getInitialData,
  persistData,
} from '@/services/dataService'
import { saveData } from '@/services/storageService'
import {
  type CompanyFilter,
  filterAppDataByCompany,
  getCompanyColor,
  getCompanyName,
  loadCompanyFilter,
  resolveCompanyIdForCreate,
  saveCompanyFilter,
} from '@/services/companyService'

interface DataContextValue {
  data: AppData
  setData: (updater: AppData | ((prev: AppData) => AppData)) => void
  /** Dados filtrados pela empresa selecionada no header */
  scoped: AppData
  companyFilter: CompanyFilter
  setCompanyFilter: (filter: CompanyFilter) => void
  showCompanyBadge: boolean
  getCompanyName: (id: string) => string
  getCompanyColor: (id: string) => string
  resolveCompanyId: (explicit?: string) => string
  notifications: AppNotification[]
  unreadCount: number
  markNotificationRead: (id: string) => void
  markNotificationIgnored: (id: string) => void
  markAllNotificationsRead: () => void
  refreshNotifications: () => void
}

const DataContext = createContext<DataContextValue | null>(null)

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setDataState] = useState<AppData>(() => getInitialData())
  const [companyFilter, setCompanyFilterState] = useState<CompanyFilter>(() => loadCompanyFilter())
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    computeNotifications(getInitialData()),
  )

  const setCompanyFilter = useCallback((filter: CompanyFilter) => {
    setCompanyFilterState(filter)
    saveCompanyFilter(filter)
  }, [])

  const scoped = useMemo(
    () => filterAppDataByCompany(data, companyFilter),
    [data, companyFilter],
  )

  const showCompanyBadge = companyFilter === 'all'

  const getCompanyNameFn = useCallback(
    (id: string) => getCompanyName(data.companies, id),
    [data.companies],
  )

  const getCompanyColorFn = useCallback(
    (id: string) => getCompanyColor(data.companies, id),
    [data.companies],
  )

  const resolveCompanyIdFn = useCallback(
    (explicit?: string) => resolveCompanyIdForCreate(companyFilter, data.companies, explicit),
    [companyFilter, data.companies],
  )

  const persist = useCallback((next: AppData) => {
    saveData(next)
    persistData(next)
  }, [])

  const setData = useCallback(
    (updater: AppData | ((prev: AppData) => AppData)) => {
      setDataState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater
        persist(next)
        return next
      })
    },
    [persist],
  )

  const refreshNotifications = useCallback(() => {
    setNotifications((prev) => {
      const computed = computeNotifications(data, companyFilter)
      const existingIds = new Set(prev.map((n) => n.id))
      const merged = [...prev, ...computed.filter((n) => !existingIds.has(n.id))]
      return merged.slice(-100)
    })
  }, [data, companyFilter])

  useEffect(() => {
    refreshNotifications()
  }, [data, companyFilter, refreshNotifications])

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)))
  }, [])

  const markNotificationIgnored = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ignored: true, read: true } : n)),
    )
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }, [])

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read && !n.ignored).length,
    [notifications],
  )

  const value = useMemo(
    () => ({
      data,
      setData,
      scoped,
      companyFilter,
      setCompanyFilter,
      showCompanyBadge,
      getCompanyName: getCompanyNameFn,
      getCompanyColor: getCompanyColorFn,
      resolveCompanyId: resolveCompanyIdFn,
      notifications,
      unreadCount,
      markNotificationRead,
      markNotificationIgnored,
      markAllNotificationsRead,
      refreshNotifications,
    }),
    [
      data,
      setData,
      scoped,
      companyFilter,
      setCompanyFilter,
      showCompanyBadge,
      getCompanyNameFn,
      getCompanyColorFn,
      resolveCompanyIdFn,
      notifications,
      unreadCount,
      markNotificationRead,
      markNotificationIgnored,
      markAllNotificationsRead,
      refreshNotifications,
    ],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used within DataProvider')
  return ctx
}

/** Atalho para módulos: dados filtrados + helpers de empresa */
export function useScopedData() {
  const ctx = useData()
  return {
    data: ctx.data,
    scoped: ctx.scoped,
    setData: ctx.setData,
    companyFilter: ctx.companyFilter,
    showCompanyBadge: ctx.showCompanyBadge,
    getCompanyName: ctx.getCompanyName,
    getCompanyColor: ctx.getCompanyColor,
    resolveCompanyId: ctx.resolveCompanyId,
    companies: ctx.data.companies,
  }
}
