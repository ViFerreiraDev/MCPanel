import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Sidebar } from '../components/mcpanel/sidebar'
import { Header } from '../components/mcpanel/header'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Badge } from '../components/ui/badge'
import { Switch } from '../components/ui/switch'
import { Slider } from '../components/ui/slider'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'
import { Separator } from '../components/ui/separator'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '../components/ui/dialog'
import { Archive, Plus, RotateCcw, Trash2, Download, Clock, Save, Loader2, Settings, Globe, HardDrive, CheckCircle } from 'lucide-react'
import { apiGet, apiPost, apiPut, apiDelete } from '../lib/api'
import { cn } from '../lib/utils'

interface BackupEntry { id: number; filename: string; sizeMb: number; createdAt: string; type: 'manual' | 'scheduled' | 'pre-restart' }
interface BackupConfig { cronExpression: string; maxBackups: number; enabled: boolean; backupBeforeRestart: boolean }

const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  manual: { label: 'Manual', color: 'bg-blue-500/15 text-blue-400 border-blue-500/30' },
  scheduled: { label: 'Automatico', color: 'bg-primary/15 text-primary border-primary/30' },
  'pre-restart': { label: 'Pre-restart', color: 'bg-warning/15 text-warning border-warning/30' },
}

const INTERVAL_OPTIONS = [
  { label: 'A cada 1 hora', value: '0 * * * *', hours: 1 },
  { label: 'A cada 3 horas', value: '0 */3 * * *', hours: 3 },
  { label: 'A cada 6 horas', value: '0 */6 * * *', hours: 6 },
  { label: 'A cada 12 horas', value: '0 */12 * * *', hours: 12 },
  { label: 'Uma vez por dia', value: '0 0 * * *', hours: 24 },
]

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function formatBytes(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`
  return `${mb} MB`
}

export default function Backups() {
  const queryClient = useQueryClient()
  const [confirmRestore, setConfirmRestore] = useState<number | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [editConfig, setEditConfig] = useState<BackupConfig | null>(null)

  const { data: backups, isLoading } = useQuery({ queryKey: ['backups'], queryFn: () => apiGet<BackupEntry[]>('/api/backups/list') })
  const { data: backupConfig } = useQuery({ queryKey: ['backup-config'], queryFn: () => apiGet<BackupConfig>('/api/backups/config') })

  const createMutation = useMutation({ mutationFn: () => apiPost<BackupEntry>('/api/backups/create'), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['backups'] }) })
  const restoreMutation = useMutation({ mutationFn: (id: number) => apiPost(`/api/backups/restore/${id}`), onSuccess: () => setConfirmRestore(null) })
  const deleteMutation = useMutation({ mutationFn: (id: number) => apiDelete(`/api/backups/${id}`), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['backups'] }) })
  const saveConfigMutation = useMutation({ mutationFn: (cfg: BackupConfig) => apiPut('/api/backups/config', cfg), onSuccess: () => { setEditConfig(null); setShowSettings(false); queryClient.invalidateQueries({ queryKey: ['backup-config'] }) } })

  const activeCfg = editConfig ?? backupConfig
  const totalSize = backups?.reduce((sum, b) => sum + b.sizeMb, 0) ?? 0

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="pl-64">
        <Header title="Backups" serverStatus="stopped" />
        <div className="p-6 space-y-6">
          {/* Stats */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="bg-card border-border"><CardContent className="p-4"><div className="text-2xl font-bold text-foreground">{backups?.length ?? 0}</div><p className="text-xs text-muted-foreground">Total de backups</p></CardContent></Card>
            <Card className="bg-card border-border"><CardContent className="p-4"><div className="text-2xl font-bold text-foreground">{formatBytes(totalSize)}</div><p className="text-xs text-muted-foreground">Armazenamento usado</p></CardContent></Card>
            <Card className="bg-card border-border"><CardContent className="p-4 flex items-center justify-between">
              <div><div className="text-2xl font-bold text-foreground">{backupConfig?.enabled ? 'Ativo' : 'Inativo'}</div><p className="text-xs text-muted-foreground">Backup automatico</p></div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="gap-2" onClick={() => { setShowSettings(!showSettings); if (!showSettings && backupConfig) setEditConfig({...backupConfig}) }}><Settings className="h-4 w-4" /></Button>
                <Button size="sm" className="gap-2" onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>
                  {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  Criar Backup
                </Button>
              </div>
            </CardContent></Card>
          </div>

          {/* Settings */}
          {showSettings && activeCfg && (
            <Card className="bg-card border-border">
              <CardHeader><CardTitle className="text-sm font-medium">Configuracoes de Backup</CardTitle></CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between"><Label>Backup automatico</Label><Switch checked={activeCfg.enabled} onCheckedChange={(v) => setEditConfig({...activeCfg, enabled: v})} /></div>
                <div className="flex items-center justify-between"><Label>Backup pre-restart</Label><Switch checked={activeCfg.backupBeforeRestart} onCheckedChange={(v) => setEditConfig({...activeCfg, backupBeforeRestart: v})} /></div>
                <div><Label className="mb-2 block">Intervalo (horas)</Label>
                  <div className="flex items-center gap-4 max-w-md">
                    <Slider value={[INTERVAL_OPTIONS.find(o => o.value === activeCfg.cronExpression)?.hours ?? 6]} onValueChange={([v]) => { const opt = INTERVAL_OPTIONS.reduce((prev, curr) => Math.abs(curr.hours - v) < Math.abs(prev.hours - v) ? curr : prev); setEditConfig({...activeCfg, cronExpression: opt.value}) }} min={1} max={24} step={1} className="flex-1" />
                    <span className="text-sm text-foreground w-8">{INTERVAL_OPTIONS.find(o => o.value === activeCfg.cronExpression)?.hours ?? 6}h</span>
                  </div>
                </div>
                <div><Label className="mb-2 block">Manter ultimos</Label>
                  <div className="flex items-center gap-4 max-w-md">
                    <Slider value={[activeCfg.maxBackups]} onValueChange={([v]) => setEditConfig({...activeCfg, maxBackups: v})} min={1} max={30} step={1} className="flex-1" />
                    <Input type="number" value={activeCfg.maxBackups} onChange={(e) => setEditConfig({...activeCfg, maxBackups: parseInt(e.target.value) || 10})} className="w-20 bg-muted/50" />
                  </div>
                </div>
                <Button size="sm" className="gap-2" onClick={() => editConfig && saveConfigMutation.mutate(editConfig)}><Save className="h-4 w-4" /> Salvar configuracao</Button>
              </CardContent>
            </Card>
          )}

          {/* Backup List */}
          <Card className="bg-card border-border">
            <CardHeader><CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Archive className="h-4 w-4" /> Backups</CardTitle></CardHeader>
            <CardContent>
              {isLoading ? <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
              : !backups?.length ? <p className="text-sm text-muted-foreground text-center py-8">Nenhum backup encontrado</p>
              : <div className="space-y-2">{backups.map((backup) => {
                const typeInfo = TYPE_CONFIG[backup.type] ?? TYPE_CONFIG.manual
                return (
                  <div key={backup.id} className="flex items-center justify-between rounded-lg bg-muted/30 px-4 py-3">
                    <div className="flex items-center gap-4">
                      <CheckCircle className="h-5 w-5 text-primary" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-foreground">{backup.filename}</span>
                          <Badge variant="outline" className={cn("text-xs", typeInfo.color)}>{typeInfo.label}</Badge>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatDate(backup.createdAt)}</span>
                          <span>{formatBytes(backup.sizeMb)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setConfirmRestore(backup.id)} title="Restaurar"><RotateCcw className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8" title="Download"><Download className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => { if (confirm(`Deletar "${backup.filename}"?`)) deleteMutation.mutate(backup.id) }} title="Excluir"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                )
              })}</div>}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Restore Dialog */}
      <Dialog open={confirmRestore !== null} onOpenChange={() => setConfirmRestore(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restaurar Backup</DialogTitle>
            <DialogDescription>O servidor precisa estar parado. O mundo atual sera preservado como medida de seguranca.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmRestore(null)}>Cancelar</Button>
            <Button onClick={() => confirmRestore && restoreMutation.mutate(confirmRestore)} disabled={restoreMutation.isPending}>{restoreMutation.isPending ? 'Restaurando...' : 'Restaurar'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
