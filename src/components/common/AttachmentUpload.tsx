import { useRef } from 'react'
import { Paperclip, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface AttachmentUploadProps {
  value?: string
  onChange: (base64: string | undefined) => void
}

export function AttachmentUpload({ value, onChange }: AttachmentUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 500 * 1024) {
      alert('Arquivo muito grande. Máximo 500KB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => onChange(reader.result as string)
    reader.readAsDataURL(file)
  }

  return (
    <div className="flex items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
        className="hidden"
        onChange={handleFile}
      />
      {value ? (
        <div className="flex items-center gap-2 rounded border border-border px-3 py-1.5 text-sm">
          <Paperclip className="h-3.5 w-3.5" />
          <span className="truncate max-w-[160px]">Anexo adicionado</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-5 w-5 text-destructive"
            onClick={() => onChange(undefined)}
          >
            <X className="h-3 w-3" />
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => inputRef.current?.click()}
        >
          <Paperclip className="mr-1.5 h-3.5 w-3.5" />
          Anexar
        </Button>
      )}
    </div>
  )
}
