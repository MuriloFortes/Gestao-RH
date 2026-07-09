import { useState, useRef } from 'react'
import { Download, FileSpreadsheet, Upload } from 'lucide-react'
import * as XLSX from 'xlsx'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'

type ImportRow = Record<string, string>

interface ColumnDef {
  key: string
  label: string
  required?: boolean
}

interface SimpleExcelImportProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  columns: ColumnDef[]
  onImport: (rows: ImportRow[], mode: 'replace' | 'append') => void
  sampleGenerator?: () => void
}

export function SimpleExcelImport({
  open,
  onOpenChange,
  title,
  columns,
  onImport,
  sampleGenerator,
}: SimpleExcelImportProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<ImportRow[] | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [mode, setMode] = useState<'replace' | 'append'>('append')
  const [fileName, setFileName] = useState('')

  const reset = () => {
    setPreview(null)
    setErrors([])
    setFileName('')
    if (inputRef.current) inputRef.current.value = ''
  }

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)

    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer)
        const workbook = XLSX.read(data, { type: 'array' })
        const sheet = workbook.Sheets[workbook.SheetNames[0]]
        const json = XLSX.utils.sheet_to_json<Record<string, string>>(sheet, { defval: '' })

        const parsed: ImportRow[] = []
        const errs: string[] = []

        for (let i = 0; i < json.length; i++) {
          const raw = json[i]
          const row: ImportRow = {}
          const missing: string[] = []

          for (const c of columns) {
            const val = raw[c.label] ?? raw[c.key] ?? ''
            row[c.key] = String(val).trim()
            if (c.required && !row[c.key]) missing.push(c.label)
          }

          if (missing.length > 0) {
            errs.push(`Linha ${i + 2}: campos obrigatórios ausentes: ${missing.join(', ')}`)
          } else {
            parsed.push(row)
          }
        }

        setPreview(parsed)
        setErrors(errs)
      } catch {
        setErrors(['Erro ao ler o arquivo. Verifique se é uma planilha .xlsx válida.'])
      }
    }
    reader.readAsArrayBuffer(file)
  }

  const handleConfirm = () => {
    if (!preview || errors.length > 0) return
    onImport(preview, mode)
    reset()
    onOpenChange(false)
  }

  const handleDownloadSample = () => {
    if (sampleGenerator) {
      sampleGenerator()
      return
    }
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet(
      [Object.fromEntries(columns.map((c) => [c.label, '']))],
      { header: columns.map((c) => c.label) },
    )
    XLSX.utils.book_append_sheet(wb, ws, 'Dados')
    XLSX.writeFile(wb, `${title.toLowerCase().replace(/\s+/g, '-')}-exemplo.xlsx`)
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { reset(); onOpenChange(v) }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar {title}</DialogTitle>
          <DialogDescription>
            Selecione um arquivo .xlsx. Colunas esperadas: {columns.map((c) => c.label).join(', ')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => inputRef.current?.click()}>
              <Upload className="mr-2 h-4 w-4" />
              Selecionar arquivo
            </Button>
            <Button variant="ghost" size="sm" onClick={handleDownloadSample}>
              <Download className="mr-2 h-4 w-4" />
              Baixar exemplo
            </Button>
          </div>
          <input ref={inputRef} type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFile} />

          {fileName && (
            <p className="text-sm text-muted-foreground">
              Arquivo: {fileName}
            </p>
          )}

          {errors.length > 0 && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
              {errors.map((e, i) => (
                <p key={i}>{e}</p>
              ))}
            </div>
          )}

          {preview && errors.length === 0 && (
            <>
              <div className="flex items-center gap-2">
                <Badge variant="success">{preview.length} registro(s) válidos</Badge>
              </div>
              <div className="max-h-48 overflow-y-auto rounded border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/50">
                      {columns.map((c) => (
                        <th key={c.key} className="whitespace-nowrap px-3 py-2 text-left font-medium">{c.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.slice(0, 20).map((row, i) => (
                      <tr key={i} className="border-t border-border/50">
                        {columns.map((c) => (
                          <td key={c.key} className="max-w-[160px] truncate px-3 py-1.5">{row[c.key]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center gap-4">
                <span className="text-sm text-muted-foreground">Modo de importação:</span>
                <label className="flex items-center gap-1.5 text-sm">
                  <input
                    type="radio"
                    name="import-mode"
                    checked={mode === 'append'}
                    onChange={() => setMode('append')}
                  />
                  Adicionar
                </label>
                <label className="flex items-center gap-1.5 text-sm">
                  <input
                    type="radio"
                    name="import-mode"
                    checked={mode === 'replace'}
                    onChange={() => setMode('replace')}
                  />
                  Substituir
                </label>
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { reset(); onOpenChange(false) }}>
            Cancelar
          </Button>
          <Button onClick={handleConfirm} disabled={!preview || errors.length > 0}>
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Importar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
