import { useRef, useState } from 'react'
import { Building2, Image as ImageLucide, Palette, Type, Square, GripHorizontal, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import {
  loadAppearance,
  saveAppearance,
  applyAppearance,
  COLOR_PRESETS,
  SECONDARY_COLOR_PRESETS,
  FONT_FAMILIES,
  FONT_SIZES,
  BORDER_RADII,
  DENSITIES,
  type AppearanceSettings,
} from '@/services/appearanceService'

const MAX_LOGO_SIZE = 2 * 1024 * 1024 // 2MB

export function AppearanceSettings() {
  const [settings, setSettings] = useState<AppearanceSettings>(() => loadAppearance())
  const [logoError, setLogoError] = useState('')
  const logoInputRef = useRef<HTMLInputElement>(null)

  const update = (partial: Partial<AppearanceSettings>) => {
    const next = { ...settings, ...partial }
    setSettings(next)
    saveAppearance(next)
    applyAppearance(next)
  }

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) {
      setLogoError('Formato permitido: PNG, JPG, WebP, SVG')
      return
    }
    if (file.size > MAX_LOGO_SIZE) {
      setLogoError('Logo deve ter no máximo 2MB')
      return
    }
    setLogoError('')
    const reader = new FileReader()
    reader.onload = () => update({ logo: reader.result as string })
    reader.readAsDataURL(file)
  }

  const removeLogo = () => {
    update({ logo: undefined })
    setLogoError('')
    if (logoInputRef.current) logoInputRef.current.value = ''
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Palette className="h-5 w-5 text-primary" />
          Aparência
        </CardTitle>
        <CardDescription>Personalize cores, fonte e espaçamento da interface</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <Label className="mb-3 flex items-center gap-2 text-sm font-medium">
            <Palette className="h-4 w-4" />
            Cor principal
          </Label>
          <div className="flex flex-wrap gap-2">
            {COLOR_PRESETS.map((preset) => {
              const active = settings.primaryColor === preset.primary
              return (
                <button
                  key={preset.primary}
                  onClick={() => update({ primaryColor: preset.primary })}
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all',
                    active ? 'border-foreground scale-110' : 'border-transparent hover:scale-105',
                  )}
                  style={{ backgroundColor: preset.primary }}
                  title={preset.name}
                >
                  {active && (
                    <span className="text-[10px] font-bold text-white drop-shadow-sm">✓</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <Label className="mb-3 flex items-center gap-2 text-sm font-medium">
            <Palette className="h-4 w-4" />
            Cor secundária
          </Label>
          <p className="mb-2 text-xs text-muted-foreground">Usada em badges, tags e elementos auxiliares</p>
          <div className="flex flex-wrap gap-2">
            {SECONDARY_COLOR_PRESETS.map((preset) => {
              const active = settings.secondaryColor === preset.secondary
              return (
                <button
                  key={preset.secondary}
                  onClick={() => update({ secondaryColor: preset.secondary })}
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all',
                    active ? 'border-foreground scale-110' : 'border-transparent hover:scale-105',
                  )}
                  style={{ backgroundColor: preset.secondary }}
                  title={preset.name}
                >
                  {active && (
                    <span className="text-[10px] font-bold text-white drop-shadow-sm">✓</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <Label className="mb-3 flex items-center gap-2 text-sm font-medium">
            <ImageLucide className="h-4 w-4" />
            Logo personalizado
          </Label>
          <p className="mb-2 text-xs text-muted-foreground">Substitui o ícone ao lado de "Gestão Integrada" no cabeçalho e sidebar</p>
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary/10 text-primary">
              {settings.logo ? (
                <img src={settings.logo} alt="Logo" className="h-full w-full object-cover" />
              ) : (
                <Building2 className="h-7 w-7" />
              )}
            </div>
            <div className="flex flex-col gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleLogoUpload}
                className="hidden"
                id="logo-upload"
              />
              <Button type="button" variant="outline" size="sm" onClick={() => logoInputRef.current?.click()}>
                <Upload className="h-3 w-3" />
                {settings.logo ? 'Trocar logo' : 'Adicionar logo'}
              </Button>
              {settings.logo && (
                <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={removeLogo}>
                  <Trash2 className="h-3 w-3" />
                  Remover
                </Button>
              )}
            </div>
          </div>
          {logoError && <p className="mt-1 text-xs text-destructive">{logoError}</p>}
        </div>

        <div>
          <Label className="mb-3 flex items-center gap-2 text-sm font-medium">
            <Type className="h-4 w-4" />
            Família da fonte
          </Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {FONT_FAMILIES.map((f) => {
              const active = settings.fontFamily === f.id
              return (
                <button
                  key={f.id}
                  onClick={() => update({ fontFamily: f.id })}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-left text-sm transition-all',
                    active
                      ? 'border-primary bg-primary/10 font-medium'
                      : 'border-border hover:bg-muted',
                  )}
                  style={{ fontFamily: f.value }}
                >
                  {f.name}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <Label className="mb-3 flex items-center gap-2 text-sm font-medium">
            <Type className="h-4 w-4" />
            Tamanho da fonte
          </Label>
          <div className="flex gap-2">
            {FONT_SIZES.map((s) => {
              const active = settings.fontSize === s.id
              return (
                <button
                  key={s.id}
                  onClick={() => update({ fontSize: s.id })}
                  className={cn(
                    'flex-1 rounded-lg border px-4 py-2 text-center text-sm transition-all',
                    active ? 'border-primary bg-primary/10 font-medium' : 'border-border hover:bg-muted',
                  )}
                >
                  {s.name}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <Label className="mb-3 flex items-center gap-2 text-sm font-medium">
            <Square className="h-4 w-4" />
            Arredondamento de bordas
          </Label>
          <div className="flex gap-2">
            {BORDER_RADII.map((r) => {
              const active = settings.borderRadius === r.id
              return (
                <button
                  key={r.id}
                  onClick={() => update({ borderRadius: r.id })}
                  className={cn(
                    'flex-1 rounded-lg border px-4 py-2 text-center text-sm transition-all',
                    active ? 'border-primary bg-primary/10 font-medium' : 'border-border hover:bg-muted',
                  )}
                >
                  {r.name}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <Label className="mb-3 flex items-center gap-2 text-sm font-medium">
            <GripHorizontal className="h-4 w-4" />
            Densidade do layout
          </Label>
          <div className="flex gap-2">
            {DENSITIES.map((d) => {
              const active = settings.density === d.id
              return (
                <button
                  key={d.id}
                  onClick={() => update({ density: d.id })}
                  className={cn(
                    'flex-1 rounded-lg border px-4 py-2 text-center text-sm transition-all',
                    active ? 'border-primary bg-primary/10 font-medium' : 'border-border hover:bg-muted',
                  )}
                >
                  {d.name}
                </button>
              )
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
