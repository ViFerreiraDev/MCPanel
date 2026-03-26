import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Sidebar } from '../components/mcpanel/sidebar'
import { Header } from '../components/mcpanel/header'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Badge } from '../components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs'
import { Switch } from '../components/ui/switch'
import { Slider } from '../components/ui/slider'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select'
import { AlertTriangle, Save, RotateCcw, Settings, Power } from 'lucide-react'
import { cn } from '../lib/utils'
import { apiGet, apiPut } from '../lib/api'
import { toast } from 'sonner'

interface ConfigField {
  key: string; label: string; description: string; type: 'number' | 'string' | 'boolean' | 'select'
  default: unknown; options?: string[]; min?: number; max?: number; requiresRestart: boolean
}

interface ConfigListItem { file: string; description: string; exists: boolean }
interface ConfigData { values: Record<string, unknown>; schema: ConfigField[]; format: string }

export default function Configs() {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState<string | null>('__panel')
  const [values, setValues] = useState<Record<string, unknown>>({})
  const [changedFields, setChangedFields] = useState<Set<string>>(new Set())
  const [message, setMessage] = useState({ type: '', text: '' })

  const { data: configList } = useQuery({
    queryKey: ['config-list'],
    queryFn: () => apiGet<ConfigListItem[]>('/api/config/list'),
  })

  const { data: configData } = useQuery({
    queryKey: ['config', activeTab],
    queryFn: async () => {
      const data = await apiGet<ConfigData>(`/api/config/${encodeURIComponent(activeTab!)}`)
      const initial: Record<string, unknown> = {}
      if (data.format === 'properties') {
        for (const field of data.schema) {
          initial[field.key] = (data.values as Record<string, string>)[field.key] ?? String(field.default)
        }
      }
      setValues(initial)
      setChangedFields(new Set())
      return data
    },
    enabled: !!activeTab,
  })

  const saveMutation = useMutation({
    mutationFn: (data: { values: Record<string, unknown>; restart: boolean }) =>
      apiPut(`/api/config/${encodeURIComponent(activeTab!)}`, data),
    onSuccess: (data: unknown) => {
      setMessage({ type: 'success', text: (data as { message?: string }).message ?? 'Salvo' })
      setChangedFields(new Set())
      queryClient.invalidateQueries({ queryKey: ['config', activeTab] })
      setTimeout(() => setMessage({ type: '', text: '' }), 5000)
    },
    onError: (err: Error) => setMessage({ type: 'error', text: err.message }),
  })

  if (configList && !activeTab) {
    const first = configList.find((c) => c.exists)
    if (first) setActiveTab(first.file)
  }

  const handleChange = (key: string, value: unknown) => {
    setValues(prev => ({ ...prev, [key]: value }))
    const field = configData?.schema.find(f => f.key === key)
    if (field) {
      const orig = (configData?.values as Record<string, string>)?.[key] ?? String(field.default)
      const next = new Set(changedFields)
      String(value) !== String(orig) ? next.add(key) : next.delete(key)
      setChangedFields(next)
    }
  }

  const hasChanges = changedFields.size > 0
  const hasRestartRequired = configData?.schema.some(f => changedFields.has(f.key) && f.requiresRestart) ?? false
  const restartCount = configData?.schema.filter(f => changedFields.has(f.key) && f.requiresRestart).length ?? 0

  // === Panel settings ===
  const [autoStart, setAutoStart] = useState(true)
  const { data: panelSettings } = useQuery({
    queryKey: ['panel-settings'],
    queryFn: () => apiGet<Record<string, string>>('/api/settings'),
  })

  useEffect(() => {
    if (panelSettings) {
      setAutoStart(panelSettings.autoStart !== 'false')
    }
  }, [panelSettings])

  const saveSettingsMutation = useMutation({
    mutationFn: (data: Record<string, string>) => apiPut('/api/settings', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['panel-settings'] })
      toast.success('Configuração salva')
    },
  })

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="pl-64">
        <Header title="Configuracoes" serverStatus="stopped" />
        <div className="p-6 space-y-6">
          {message.text && (
            <div className={cn("px-4 py-2 rounded-lg text-sm border", message.type === 'error' ? 'bg-destructive/10 border-destructive/20 text-destructive' : 'bg-primary/10 border-primary/20 text-primary')}>
              {message.text}
            </div>
          )}

          <Tabs value={activeTab ?? undefined} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="__panel">Painel</TabsTrigger>
              {configList?.map(cfg => (
                <TabsTrigger key={cfg.file} value={cfg.file} disabled={!cfg.exists}>{cfg.file}</TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="__panel">
              <Card className="bg-card border-border">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Power className="h-5 w-5 text-muted-foreground" />
                    Configurações do Painel
                  </CardTitle>
                  <CardDescription>Configurações gerais do MCPanel</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="flex items-center justify-between pb-4 border-b border-border">
                    <div className="space-y-1">
                      <Label className="text-sm font-medium text-foreground">Auto-iniciar servidor</Label>
                      <p className="text-xs text-muted-foreground">Inicia o servidor Minecraft automaticamente quando o painel ligar</p>
                    </div>
                    <Switch
                      checked={autoStart}
                      onCheckedChange={(checked) => {
                        setAutoStart(checked)
                        saveSettingsMutation.mutate({ autoStart: String(checked) })
                      }}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {activeTab && configData && configData.format === 'properties' && configData.schema.length > 0 && (
              <TabsContent value={activeTab}>
                <Card className="bg-card border-border">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2 text-lg"><Settings className="h-5 w-5 text-muted-foreground" />{activeTab}</CardTitle>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" disabled={!hasChanges} className="gap-2" onClick={() => { setValues({}); setChangedFields(new Set()); queryClient.invalidateQueries({ queryKey: ['config', activeTab] }) }}>
                          <RotateCcw className="h-4 w-4" /> Reverter
                        </Button>
                        {hasRestartRequired ? (
                          <Button size="sm" disabled={!hasChanges} className="gap-2" onClick={() => saveMutation.mutate({ values, restart: true })}>
                            <Save className="h-4 w-4" /> Salvar e Reiniciar
                          </Button>
                        ) : (
                          <Button size="sm" disabled={!hasChanges} className="gap-2" onClick={() => saveMutation.mutate({ values, restart: false })}>
                            <Save className="h-4 w-4" /> Salvar
                          </Button>
                        )}
                      </div>
                    </div>
                    {hasRestartRequired && (
                      <div className="flex items-center gap-2 mt-3 p-3 rounded-lg bg-warning/10 border border-warning/20">
                        <AlertTriangle className="h-4 w-4 text-warning" />
                        <span className="text-sm text-warning">{restartCount} {restartCount === 1 ? 'alteracao requer' : 'alteracoes requerem'} reiniciar o servidor</span>
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {configData.schema.map((field) => {
                      const currentValue = values[field.key] ?? (configData.values as Record<string, string>)[field.key] ?? String(field.default)
                      return (
                        <div key={field.key} className={cn("space-y-2 pb-4 border-b border-border last:border-0 last:pb-0", changedFields.has(field.key) && "bg-primary/5 -mx-4 px-4 py-3 rounded-lg")}>
                          <div className="flex items-center gap-2">
                            <Label htmlFor={field.key} className="text-sm font-medium text-foreground">{field.label}</Label>
                            {field.requiresRestart && <Badge variant="outline" className="text-xs text-warning border-warning/30">Requer restart</Badge>}
                          </div>
                          {field.description && <p className="text-xs text-muted-foreground">{field.description}</p>}
                          <div className="mt-2">
                            {field.type === 'boolean' && <Switch id={field.key} checked={String(currentValue) === 'true'} onCheckedChange={(checked) => handleChange(field.key, String(checked))} />}
                            {field.type === 'string' && <Input id={field.key} value={String(currentValue)} onChange={(e) => handleChange(field.key, e.target.value)} className="max-w-md bg-muted/50" />}
                            {field.type === 'number' && (
                              <div className="flex items-center gap-4 max-w-md">
                                <Slider value={[Number(currentValue)]} onValueChange={([v]) => handleChange(field.key, String(v))} min={field.min} max={field.max} step={1} className="flex-1" />
                                <Input type="number" value={String(currentValue)} onChange={(e) => handleChange(field.key, e.target.value)} min={field.min} max={field.max} className="w-20 bg-muted/50" />
                              </div>
                            )}
                            {field.type === 'select' && field.options && (
                              <Select value={String(currentValue)} onValueChange={(v) => handleChange(field.key, v)}>
                                <SelectTrigger className="max-w-md bg-muted/50"><SelectValue /></SelectTrigger>
                                <SelectContent>{field.options.map(opt => <SelectItem key={opt} value={opt}>{opt.charAt(0).toUpperCase() + opt.slice(1)}</SelectItem>)}</SelectContent>
                              </Select>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </CardContent>
                </Card>
              </TabsContent>
            )}
          </Tabs>
        </div>
      </main>
    </div>
  )
}
