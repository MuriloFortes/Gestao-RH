import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'

export interface BatchAction {
  label: string
  icon?: ReactNode
  onClick: () => void
  variant?: 'default' | 'destructive' | 'outline'
  disabled?: boolean
}

interface BatchActionsBarProps {
  selectedCount: number
  actions: BatchAction[]
  onClear: () => void
}

export function BatchActionsBar({ selectedCount, actions, onClear }: BatchActionsBarProps) {
  if (selectedCount === 0) return null

  return (
    <div className="sticky bottom-0 z-10 -mx-6 mt-2 flex items-center gap-3 border-t bg-background px-6 py-3 shadow-lg">
      <span className="whitespace-nowrap text-sm font-medium">
        {selectedCount} selecionado(s)
      </span>
      <div className="flex flex-1 gap-2">
        {actions.map((action, i) => (
          <Button
            key={i}
            size="sm"
            variant={action.variant ?? 'default'}
            disabled={action.disabled}
            onClick={action.onClick}
          >
            {action.icon && <span className="mr-1.5">{action.icon}</span>}
            {action.label}
          </Button>
        ))}
      </div>
      <Button variant="ghost" size="sm" onClick={onClear}>
        <X className="mr-1 h-3.5 w-3.5" />
        Limpar
      </Button>
    </div>
  )
}
