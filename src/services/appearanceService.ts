export type FontSize = 'small' | 'medium' | 'large'
export type FontFamily = 'inter' | 'system' | 'serif' | 'mono'
export type BorderRadius = 'none' | 'small' | 'medium' | 'large'
export type Density = 'compact' | 'comfortable' | 'spacious'

export interface AppearanceSettings {
  primaryColor: string
  secondaryColor: string
  fontSize: FontSize
  fontFamily: FontFamily
  borderRadius: BorderRadius
  density: Density
  logo?: string
}

export interface ColorPreset {
  name: string
  primary: string
  primaryForeground: string
  ring: string
  accent: string
  accentForeground: string
}

export interface SecondaryPreset {
  name: string
  secondary: string
  secondaryForeground: string
  backgroundLight: string
  backgroundDark: string
}

const STORAGE_KEY = 'gestao-appearance'

export const COLOR_PRESETS: ColorPreset[] = [
  { name: 'Azul', primary: '#2563eb', primaryForeground: '#ffffff', ring: '#2563eb', accent: '#eff6ff', accentForeground: '#1e40af' },
  { name: 'Verde', primary: '#16a34a', primaryForeground: '#ffffff', ring: '#16a34a', accent: '#f0fdf4', accentForeground: '#166534' },
  { name: 'Roxo', primary: '#7c3aed', primaryForeground: '#ffffff', ring: '#7c3aed', accent: '#f5f3ff', accentForeground: '#5b21b6' },
  { name: 'Laranja', primary: '#ea580c', primaryForeground: '#ffffff', ring: '#ea580c', accent: '#fff7ed', accentForeground: '#9a3412' },
  { name: 'Vermelho', primary: '#dc2626', primaryForeground: '#ffffff', ring: '#dc2626', accent: '#fef2f2', accentForeground: '#991b1b' },
  { name: 'Teal', primary: '#0d9488', primaryForeground: '#ffffff', ring: '#0d9488', accent: '#f0fdfa', accentForeground: '#115e59' },
  { name: 'Cinza', primary: '#475569', primaryForeground: '#ffffff', ring: '#475569', accent: '#f8fafc', accentForeground: '#1e293b' },
]

export const SECONDARY_COLOR_PRESETS: SecondaryPreset[] = [
  { name: 'Slate', secondary: '#64748b', secondaryForeground: '#ffffff', backgroundLight: '#f8fafc', backgroundDark: '#0f172a' },
  { name: 'Índigo', secondary: '#6366f1', secondaryForeground: '#ffffff', backgroundLight: '#eef2ff', backgroundDark: '#1e1b4b' },
  { name: 'Esmeralda', secondary: '#10b981', secondaryForeground: '#ffffff', backgroundLight: '#ecfdf5', backgroundDark: '#022c22' },
  { name: 'Âmbar', secondary: '#f59e0b', secondaryForeground: '#ffffff', backgroundLight: '#fffbeb', backgroundDark: '#292524' },
  { name: 'Rosa', secondary: '#f43f5e', secondaryForeground: '#ffffff', backgroundLight: '#fff1f2', backgroundDark: '#2d1b1e' },
  { name: 'Ciano', secondary: '#06b6d4', secondaryForeground: '#ffffff', backgroundLight: '#ecfeff', backgroundDark: '#042f2e' },
  { name: 'Violeta', secondary: '#8b5cf6', secondaryForeground: '#ffffff', backgroundLight: '#f5f3ff', backgroundDark: '#1e1b4b' },
]

export const FONT_FAMILIES: { id: FontFamily; name: string; value: string }[] = [
  { id: 'inter', name: 'Inter (Padrão)', value: "'Inter', system-ui, sans-serif" },
  { id: 'system', name: 'Sistema', value: "system-ui, -apple-system, sans-serif" },
  { id: 'serif', name: 'Serifada', value: "'Merriweather', Georgia, serif" },
  { id: 'mono', name: 'Monoespaçada', value: "'JetBrains Mono', 'Fira Code', monospace" },
]

export const FONT_SIZES: { id: FontSize; name: string; value: string }[] = [
  { id: 'small', name: 'Pequeno', value: '14px' },
  { id: 'medium', name: 'Médio', value: '16px' },
  { id: 'large', name: 'Grande', value: '18px' },
]

export const BORDER_RADII: { id: BorderRadius; name: string; sm: string; md: string; lg: string }[] = [
  { id: 'none', name: 'Nenhum', sm: '0', md: '0', lg: '0' },
  { id: 'small', name: 'Pequeno', sm: '0.25rem', md: '0.375rem', lg: '0.5rem' },
  { id: 'medium', name: 'Médio', sm: '0.375rem', md: '0.5rem', lg: '0.75rem' },
  { id: 'large', name: 'Grande', sm: '0.5rem', md: '0.75rem', lg: '1rem' },
]

export const DENSITIES: { id: Density; name: string }[] = [
  { id: 'compact', name: 'Compacto' },
  { id: 'comfortable', name: 'Confortável' },
  { id: 'spacious', name: 'Espaçoso' },
]

const DEFAULT: AppearanceSettings = {
  primaryColor: '#2563eb',
  secondaryColor: '#64748b',
  fontSize: 'medium',
  fontFamily: 'inter',
  borderRadius: 'medium',
  density: 'comfortable',
}

export function loadAppearance(): AppearanceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT }
    return { ...DEFAULT, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT }
  }
}

export function saveAppearance(settings: AppearanceSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch { }
}

export function applyAppearance(settings: AppearanceSettings): void {
  const preset = COLOR_PRESETS.find((p) => p.primary === settings.primaryColor)
  const secPreset = SECONDARY_COLOR_PRESETS.find((s) => s.secondary === settings.secondaryColor)
  const root = document.documentElement

  if (preset) {
    root.style.setProperty('--color-primary', preset.primary)
    root.style.setProperty('--color-primary-foreground', preset.primaryForeground)
    root.style.setProperty('--color-ring', preset.ring)
    root.style.setProperty('--color-accent', preset.accent)
    root.style.setProperty('--color-accent-foreground', preset.accentForeground)
  }

  if (secPreset) {
    root.style.setProperty('--color-secondary', secPreset.secondary)
    root.style.setProperty('--color-secondary-foreground', secPreset.secondaryForeground)
    const isDark = root.classList.contains('dark')
    root.style.setProperty('--color-background', isDark ? secPreset.backgroundDark : secPreset.backgroundLight)
  }

  const font = FONT_FAMILIES.find((f) => f.id === settings.fontFamily)
  if (font) root.style.setProperty('--font-family', font.value)

  const size = FONT_SIZES.find((s) => s.id === settings.fontSize)
  if (size) root.style.fontSize = size.value

  const radii = BORDER_RADII.find((r) => r.id === settings.borderRadius)
  if (radii) {
    root.style.setProperty('--radius-sm', radii.sm)
    root.style.setProperty('--radius-md', radii.md)
    root.style.setProperty('--radius-lg', radii.lg)
  }

  root.setAttribute('data-density', settings.density)
}
