import { useRef, useState } from 'react'
import { Building2, Database, Download, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import type { Company } from '@/types'
import { useData } from '@/context/DataContext'
import { createSeedData } from '@/services/dataService'
import { exportConsolidatedExcel } from '@/services/exportService'
import { clearAllData, exportBackup, importBackup } from '@/services/storageService'
import { generateSampleSpreadsheet } from '@/services/excelService'
import { notifyError, notifySuccess } from '@/services/notificationService'
import { CompanyFormDialog } from '@/components/common/CompanyFormDialog'
import { AppearanceSettings } from '@/components/AppearanceSettings'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'

export function SettingsModule() {
  const { data, setData, companyFilter } = useData()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [companyFormOpen, setCompanyFormOpen] = useState(false)
  const [editingCompany, setEditingCompany] = useState<Company | null>(null)

  const activeCompanies = data.companies.filter((c) => c.active)

  const handleExport = () => {
    exportBackup(data)
    notifySuccess('Backup exportado com sucesso')
  }

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const imported = await importBackup(file)
      setData(imported)
      notifySuccess('Backup importado com sucesso')
    } catch {
      notifyError('Erro ao importar backup', 'Verifique se o arquivo JSON é válido.')
    }
    e.target.value = ''
  }

  const handleClear = () => {
    if (!window.confirm('Tem certeza que deseja apagar TODOS os dados? Esta ação não pode ser desfeita.')) {
      return
    }
    clearAllData()
    const seed = createSeedData()
    setData(seed)
    notifySuccess('Dados limpos', 'Dados de exemplo recarregados.')
  }

  const handleReloadSeed = () => {
    if (!window.confirm('Recarregar dados de exemplo? Dados atuais serão substituídos.')) return
    const seed = createSeedData()
    setData(seed)
    notifySuccess('Dados de exemplo recarregados')
  }

  const handleSaveCompany = (company: Company) => {
    const isEdit = data.companies.some((c) => c.id === company.id)
    setData((prev) => ({
      ...prev,
      companies: isEdit
        ? prev.companies.map((c) => (c.id === company.id ? company : c))
        : [...prev.companies, company],
    }))
    notifySuccess(isEdit ? 'Empresa atualizada' : 'Empresa adicionada')
  }

  const handleToggleCompany = (company: Company) => {
    setData((prev) => ({
      ...prev,
      companies: prev.companies.map((c) =>
        c.id === company.id ? { ...c, active: !c.active } : c,
      ),
    }))
    notifySuccess(company.active ? 'Empresa desativada' : 'Empresa reativada')
  }

  const handleDeleteCompany = (company: Company) => {
    if (
      !window.confirm(
        `Excluir "${company.name}"? Os registros vinculados permanecerão com o ID da empresa.`,
      )
    ) {
      return
    }
    setData((prev) => ({
      ...prev,
      companies: prev.companies.filter((c) => c.id !== company.id),
    }))
    notifySuccess('Empresa excluída')
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Configurações</h2>
        <p className="text-muted-foreground">Empresas, backup e gerenciamento de dados locais</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Empresas
              </CardTitle>
              <CardDescription>
                {data.companies.length} cadastrada(s) · {activeCompanies.length} ativa(s)
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => exportConsolidatedExcel(data, companyFilter)}>
                <Download className="mr-2 h-4 w-4" />
                Exportar consolidado
              </Button>
              <Button
                onClick={() => {
                  setEditingCompany(null)
                  setCompanyFormOpen(true)
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Nova empresa
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {data.companies.map((company) => (
              <div
                key={company.id}
                className="flex items-center justify-between rounded-lg border border-border p-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: company.color }}
                  />
                  <div>
                    <p className="font-medium">{company.name}</p>
                    {(company.tradeName || company.cnpj) && (
                      <p className="text-xs text-muted-foreground">
                        {[company.tradeName, company.cnpj].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                  {!company.active && (
                    <Badge variant="secondary" className="text-[10px]">
                      Inativa
                    </Badge>
                  )}
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggleCompany(company)}
                  >
                    {company.active ? 'Desativar' : 'Ativar'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => {
                      setEditingCompany(company)
                      setCompanyFormOpen(true)
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive"
                    onClick={() => handleDeleteCompany(company)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
            {data.companies.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Nenhuma empresa cadastrada
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5 text-primary" />
              Dados Locais
            </CardTitle>
            <CardDescription>
              Todos os dados são persistidos no localStorage do navegador.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Empresas</span>
              <span className="font-medium">{data.companies.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Transações</span>
              <span className="font-medium">{data.transactions.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Colaboradores</span>
              <span className="font-medium">{data.employees.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Necessidades de compra</span>
              <span className="font-medium">{data.purchaseNeeds.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Itens de estoque</span>
              <span className="font-medium">{data.inventoryItems.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Benefícios (RH)</span>
              <span className="font-medium">{data.benefits.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Exames (RH)</span>
              <span className="font-medium">{data.exams.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Movimentações de estoque</span>
              <span className="font-medium">{data.stockMovements.length}</span>
            </div>
            <Separator />
            <Button variant="outline" className="w-full" onClick={handleReloadSeed}>
              Recarregar dados de exemplo
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-5 w-5 text-primary" />
              Backup & Importação
            </CardTitle>
            <CardDescription>Exporte ou restaure seus dados em formato JSON.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" />
              Exportar backup (JSON)
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleImport}
            />
            <Button variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()}>
              <Upload className="mr-2 h-4 w-4" />
              Importar backup
            </Button>
            <Button variant="outline" className="w-full" onClick={() => generateSampleSpreadsheet()}>
              <Download className="mr-2 h-4 w-4" />
              Baixar planilha Excel de exemplo
            </Button>
          </CardContent>
        </Card>
      </div>

      <AppearanceSettings />

      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <Trash2 className="h-5 w-5" />
            Zona de perigo
          </CardTitle>
          <CardDescription>Apaga todos os dados e recarrega exemplos.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={handleClear}>
            Limpar todos os dados
          </Button>
        </CardContent>
      </Card>

      <CompanyFormDialog
        open={companyFormOpen}
        onOpenChange={setCompanyFormOpen}
        company={editingCompany}
        onSave={handleSaveCompany}
      />
    </div>
  )
}
