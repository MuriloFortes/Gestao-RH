import { useState, useCallback } from 'react'

interface ConfirmConfig {
  title: string
  description: string
  confirmLabel?: string
  variant?: 'default' | 'destructive'
  onConfirm: () => void
}

export function useConfirmDialog() {
  const [config, setConfig] = useState<ConfirmConfig | null>(null)

  const confirm = useCallback((cfg: ConfirmConfig) => setConfig(cfg), [])

  const close = useCallback(() => setConfig(null), [])

  return {
    config,
    confirm,
    close,
    open: config !== null,
  }
}
