import type { AppData } from '@/types'
import { normalizeAppData } from '@/services/dataService'

export const STORAGE_KEY = 'gestao-integrada-data'

/** Notifica o usuário quando o localStorage enche. */
function notifyQuotaError() {
  try {
    const msg =
      'Armazenamento local cheio. Exporte um backup e limpe dados antigos para continuar salvando.'
    window.dispatchEvent(
      new CustomEvent('gestao-quota-error', { detail: { message: msg } }),
    )
  } catch {
    /* ignore */
  }
}

export function loadData(): AppData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as AppData
  } catch {
    return null
  }
}

export function saveData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 1014 ||
        err.code === 22)
    if (isQuota) {
      notifyQuotaError()
    } else {
      throw err
    }
  }
}

/** Estimativa de uso do localStorage em bytes. */
export function getDataSizeEstimate(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? ''
    return raw.length * 2
  } catch {
    return 0
  }
}

export function exportBackup(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `gestao-integrada-backup-${new Date().toISOString().split('T')[0]}.json`
  link.click()
  URL.revokeObjectURL(url)
}

export async function importBackup(file: File): Promise<AppData> {
  const text = await file.text()
  const parsed = JSON.parse(text) as Partial<AppData> & Record<string, unknown>
  const data = normalizeAppData(parsed)
  saveData(data)
  return data
}

export function clearAllData(): void {
  localStorage.removeItem(STORAGE_KEY)
}
