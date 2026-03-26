import { Card, CardContent } from '../ui/card'
import { Badge } from '../ui/badge'
import { cn } from '../../lib/utils'

type ServerStatus = 'stopped' | 'starting' | 'running' | 'stopping'

interface ServerInfo {
  status: ServerStatus
  uptime: number
  pid: number | null
  maxPlayers: number
  onlinePlayers: number
  version?: string
  modpack?: string
  startProgress?: { percent: number; label: string }
}

interface ServerStatusBarProps {
  serverInfo: ServerInfo
}

function formatUptime(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return `${hours}h ${minutes}m`
}

export function ServerStatusBar({ serverInfo }: ServerStatusBarProps) {
  const getStatusConfig = () => {
    switch (serverInfo.status) {
      case 'running':
        return { label: 'Online', color: 'bg-success', textColor: 'text-success', pulse: true }
      case 'starting':
        return { label: 'Iniciando', color: 'bg-warning', textColor: 'text-warning', pulse: true }
      case 'stopping':
        return { label: 'Parando', color: 'bg-warning', textColor: 'text-warning', pulse: true }
      case 'stopped':
        return { label: 'Offline', color: 'bg-destructive', textColor: 'text-destructive', pulse: false }
    }
  }

  const statusConfig = getStatusConfig()

  return (
    <Card className="bg-card border-border">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className={cn(
                "h-3 w-3 rounded-full",
                statusConfig.color,
                statusConfig.pulse && "animate-pulse"
              )} />
              <span className={cn("font-semibold", statusConfig.textColor)}>
                Servidor {statusConfig.label}
              </span>
            </div>
            {serverInfo.modpack && (
              <Badge variant="outline" className="text-xs">
                {serverInfo.modpack} {serverInfo.version && `v${serverInfo.version}`}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            {serverInfo.status === 'running' && (
              <>
                <div>
                  <span className="text-foreground font-medium">
                    {formatUptime(serverInfo.uptime)}
                  </span>
                  <span className="ml-1">uptime</span>
                </div>
                <div>
                  <span className="text-foreground font-medium">
                    {serverInfo.onlinePlayers}/{serverInfo.maxPlayers}
                  </span>
                  <span className="ml-1">jogadores</span>
                </div>
                {serverInfo.pid && (
                  <div>
                    <span className="text-muted-foreground">PID:</span>
                    <span className="ml-1 font-mono text-foreground">{serverInfo.pid}</span>
                  </div>
                )}
              </>
            )}
            {serverInfo.status === 'starting' && serverInfo.startProgress && (
              <span className="text-warning text-xs">
                {serverInfo.startProgress.label} — {serverInfo.startProgress.percent}%
              </span>
            )}
          </div>
        </div>

        {serverInfo.status === 'starting' && serverInfo.startProgress && (
          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-warning transition-all duration-700 ease-out"
                style={{ width: `${serverInfo.startProgress.percent}%` }}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
