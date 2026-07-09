import { useState } from 'react'
import {
  Bell,
  Check,
  CheckCheck,
  X,
  AlertTriangle,
  Truck,
  Stethoscope,
  FileWarning,
  Wallet,
  Warehouse,
} from 'lucide-react'
import { useData } from '@/context/DataContext'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { formatDateTime } from '@/utils/formatters'
import { cn } from '@/lib/utils'
import type { NotificationType, NavItem } from '@/types'
import { useNavigate } from '@/context/NavigationContext'

const iconMap: Record<NotificationType, typeof Bell> = {
  pagamento_vencido: Wallet,
  recebimento_vencido: Wallet,
  entrega_hoje: Truck,
  exame_hoje: Stethoscope,
  cotacao_vencendo: FileWarning,
  estoque_baixo: Warehouse,
  info: Bell,
}

const colorMap: Record<NotificationType, string> = {
  pagamento_vencido: 'text-destructive bg-destructive/10',
  recebimento_vencido: 'text-destructive bg-destructive/10',
  entrega_hoje: 'text-primary bg-primary/10',
  exame_hoje: 'text-warning bg-warning/15',
  cotacao_vencendo: 'text-warning bg-warning/15',
  estoque_baixo: 'text-warning bg-warning/15',
  info: 'text-secondary bg-muted',
}

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markNotificationIgnored,
    markAllNotificationsRead,
  } = useData()
  const navigate = useNavigate()

  const navMap: Record<NotificationType, NavItem> = {
    pagamento_vencido: 'finance',
    recebimento_vencido: 'finance',
    entrega_hoje: 'purchases',
    exame_hoje: 'rh-exams',
    cotacao_vencendo: 'purchases',
    estoque_baixo: 'inventory',
    info: 'dashboard',
  }

  const handleNotificationClick = (notification: typeof notifications[0]) => {
    markNotificationRead(notification.id)
    setOpen(false)
    navigate(navMap[notification.type])
  }

  const recent = notifications
    .filter((n) => !n.ignored)
    .slice()
    .reverse()
    .slice(0, 50)

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        className="relative"
        onClick={() => setOpen(!open)}
        aria-label="Notificações"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-lg border border-border bg-card shadow-lg sm:w-96">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-primary" />
                <span className="font-semibold">Notificações</span>
                {unreadCount > 0 && (
                  <Badge variant="destructive" className="text-[10px]">
                    {unreadCount} nova(s)
                  </Badge>
                )}
              </div>
              {unreadCount > 0 && (
                <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={markAllNotificationsRead}>
                  <CheckCheck className="mr-1 h-3 w-3" />
                  Ler todas
                </Button>
              )}
            </div>

            <ScrollArea className="h-[360px]">
              {recent.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 p-8 text-center text-muted-foreground">
                  <Bell className="h-8 w-8 opacity-40" />
                  <p className="text-sm">Nenhuma notificação</p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {recent.map((notification) => {
                    const Icon = iconMap[notification.type] ?? AlertTriangle
                    return (
                      <div
                        key={notification.id}
                        className={cn(
                          'flex cursor-pointer gap-3 p-4 transition-colors hover:bg-accent',
                          !notification.read && 'bg-accent/50',
                        )}
                        onClick={() => handleNotificationClick(notification)}
                      >
                        <div
                          className={cn(
                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                            colorMap[notification.type],
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">{notification.title}</p>
                          <p className="text-xs text-muted-foreground">{notification.message}</p>
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            {formatDateTime(notification.createdAt)}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col gap-1">
                          {!notification.read && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => markNotificationRead(notification.id)}
                              aria-label="Marcar como lida"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground"
                            onClick={() => markNotificationIgnored(notification.id)}
                            aria-label="Ignorar"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </ScrollArea>

            <Separator />
            <div className="px-4 py-2 text-center text-xs text-muted-foreground">
              Histórico dos últimos 30 dias
            </div>
          </div>
        </>
      )}
    </div>
  )
}
