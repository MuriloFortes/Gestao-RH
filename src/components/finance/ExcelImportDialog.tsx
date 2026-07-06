import { useRef, useState } from 'react'
import { AlertTriangle, Download, FileSpreadsheet, Upload } from 'lucide-react'
import type { Transaction } from '@/types'
import {
  generateSampleSpreadsheet,
  parseTransactionsExcel,
  rowsToTransactions,
  type ExcelImportRow,
} from '@/services/excelService'
import { formatCurrency, formatDate } from '@/utils/formatters'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { notifyError, notifySuccess } from '@/services/notificationService'

interface ExcelImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  companyId: string
  companyNameToId?: Map<string, string>
  onImport: (transactions: Transaction[], mode: 'replace' | 'append') => void
}

export function ExcelImportDialog({
  open,
  onOpenChange,
  companyId,
  companyNameToId,
  onImport,
}: ExcelImportDialogProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<ExcelImportRow[]>([])
  const [errors, setErrors] = useState<{ row: number; message: string }[]>([])
  const [fileName, setFileName] = useState('')
  const [mode, setMode] = useState<'replace' | 'append'>('append')
  const [loading, setLoading] = useState(false)

  const reset = () => {
    setPreview([])
    setErrors([])
    setFileName('')
    setMode('append')
    if (fileRef.current) fileRef.current.value = ''
  }

  const handleClose = (value: boolean) => {
    if (!value) reset()
    onOpenChange(value)
  }

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      notifyError('Formato inválido', 'Selecione um arquivo .xlsx')
      return
    }

    setLoading(true)
    setFileName(file.name)
    try {
      const result = await parseTransactionsExcel(file)
      setPreview(result.valid)
      setErrors(result.errors)
      if (result.valid.length === 0 && result.errors.length > 0) {
        notifyError('Nenhuma linha válida encontrada')
      }
    } catch {
      notifyError('Erro ao ler planilha')
      reset()
    } finally {
      setLoading(false)
    }
  }

  const handleConfirm = () => {
    if (preview.length === 0) {
      notifyError('Nenhum dado para importar')
      return
    }
    const transactions = rowsToTransactions(preview, companyId, companyNameToId)
    onImport(transactions, mode)
    notifySuccess(`${transactions.length} transação(ões) importada(s)`)
    handleClose(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Importar Planilha Excel
          </DialogTitle>
          <DialogDescription>
            Colunas esperadas: Empresa, Tipo, Descrição, Fornecedor/Cliente, Valor, Data Vencimento,
            Data Pagamento (opcional), Status (opcional)
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={handleFile}
            />
            <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={loading}>
              <Upload className="mr-2 h-4 w-4" />
              {loading ? 'Processando...' : 'Selecionar arquivo .xlsx'}
            </Button>
            <Button variant="ghost" onClick={() => generateSampleSpreadsheet()}>
              <Download className="mr-2 h-4 w-4" />
              Baixar exemplo
            </Button>
          </div>

          {fileName && (
            <p className="text-sm text-muted-foreground">
              Arquivo: <span className="font-medium text-foreground">{fileName}</span>
            </p>
          )}

          {errors.length > 0 && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
              <div className="mb-2 flex items-center gap-2 text-sm font-medium text-destructive">
                <AlertTriangle className="h-4 w-4" />
                {errors.length} erro(s) encontrado(s)
              </div>
              <ul className="max-h-24 space-y-1 overflow-y-auto text-xs text-muted-foreground">
                {errors.map((err) => (
                  <li key={`${err.row}-${err.message}`}>
                    Linha {err.row}: {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {preview.length > 0 && (
            <>
              <div className="flex items-center gap-3">
                <Badge variant="success">{preview.length} linha(s) válida(s)</Badge>
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Modo de importação:</Label>
                  <Select value={mode} onValueChange={(v) => setMode(v as 'replace' | 'append')}>
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="append">Adicionar aos existentes</SelectItem>
                      <SelectItem value="replace">Substituir todos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <ScrollArea className="h-48 rounded-md border border-border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Empresa</th>
                      <th className="px-3 py-2 text-left font-medium">Tipo</th>
                      <th className="px-3 py-2 text-left font-medium">Descrição</th>
                      <th className="px-3 py-2 text-left font-medium">Fornecedor</th>
                      <th className="px-3 py-2 text-right font-medium">Valor</th>
                      <th className="px-3 py-2 text-left font-medium">Vencimento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((row, i) => (
                      <tr key={i} className="border-t border-border">
                        <td className="px-3 py-2">{row.empresa || '-'}</td>
                        <td className="px-3 py-2 capitalize">{row.tipo}</td>
                        <td className="max-w-[140px] truncate px-3 py-2">{row.descricao}</td>
                        <td className="max-w-[120px] truncate px-3 py-2">{row.fornecedorCliente}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(row.valor)}</td>
                        <td className="px-3 py-2">{formatDate(row.dataVencimento)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollArea>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)}>
            Cancelar
          </Button>
          <Button onClick={handleConfirm} disabled={preview.length === 0}>
            Confirmar importação
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
