export function isValidEmail(email: string): boolean {
  if (!email) return true
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function isPositiveNumber(value: number): boolean {
  return !Number.isNaN(value) && value > 0
}

export function isNonEmpty(value: string): boolean {
  return value.trim().length > 0
}

export function isValidDateString(value: string): boolean {
  if (!value) return false
  const date = new Date(value)
  return !Number.isNaN(date.getTime())
}
