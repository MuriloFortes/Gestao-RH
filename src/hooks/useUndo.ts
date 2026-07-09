import { useCallback, useRef } from 'react'

interface UndoState<T> {
  data: T
  timestamp: number
  label: string
}

export function useUndo<T>() {
  const undoRef = useRef<UndoState<T> | null>(null)

  const save = useCallback((data: T, label: string) => {
    undoRef.current = { data, timestamp: Date.now(), label }
  }, [])

  const pop = useCallback((): UndoState<T> | null => {
    const state = undoRef.current
    undoRef.current = null
    return state
  }, [])

  return { save, pop }
}
