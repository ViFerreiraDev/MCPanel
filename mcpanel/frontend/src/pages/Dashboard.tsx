import { useState, useCallback } from 'react'
import { Sidebar } from '../components/mcpanel/sidebar'
import { Header } from '../components/mcpanel/header'
import { MetricsCard } from '../components/mcpanel/metrics-card'
import { PlayerList } from '../components/mcpanel/player-list'
import { Terminal, type LogEntry } from '../components/mcpanel/terminal'
import { ServerStatusBar } from '../components/mcpanel/server-status'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { Cpu, HardDrive, MemoryStick, Gauge, Activity } from 'lucide-react'
import { useWebSocket } from '../hooks/useWebSocket'
import { useMetrics } from '../hooks/useMetrics'

type ServerStatus = 'stopped' | 'starting' | 'running' | 'stopping'

interface ServerInfo {
  status: ServerStatus
  pid: number | null
  uptimeSeconds: number
  playerCount: number
  players: string[]
  startProgress?: { percent: number; label: string }
}

function formatUptime(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return `${hours}h ${minutes}m`
}

export default function Dashboard() {
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [serverInfo, setServerInfo] = useState<ServerInfo>({
    status: 'stopped', pid: null, uptimeSeconds: 0, playerCount: 0, players: [],
  })

  const handleMessage = useCallback((data: unknown) => {
    const msg = data as { type: string; data: unknown; timestamp?: string }
    switch (msg.type) {
      case 'buffer':
        setLogs((msg.data as string[]).map((line, i) => ({
          id: `buf-${i}`, timestamp: new Date(), level: 'INFO' as const, message: line,
        })))
        break
      case 'log':
        setLogs((prev) => [...prev.slice(-200), {
          id: Date.now().toString(), timestamp: new Date(), level: 'INFO' as const, message: msg.data as string,
        }])
        break
      case 'status':
        setServerInfo(msg.data as ServerInfo)
        break
      case 'players':
        setServerInfo((prev) => ({
          ...prev,
          players: (msg.data as { players: string[] }).players,
          playerCount: (msg.data as { players: string[] }).players.length,
        }))
        break
    }
  }, [])

  const { sendMessage } = useWebSocket('/ws/console', { onMessage: handleMessage })
  const { system, process: proc, jvm, tps } = useMetrics()

  const handleAction = (action: string) => sendMessage({ type: 'action', data: action })
  const handleSendCommand = (cmd: string) => sendMessage({ type: 'command', data: cmd })

  const heapUsedGb = (jvm.heapUsedMb / 1024).toFixed(1)
  const heapMaxGb = (jvm.heapMaxMb / 1024).toFixed(1)
  const ramPercent = system.ramTotal > 0 ? (system.ramUsed / system.ramTotal) * 100 : 0
  const diskPercent = system.diskTotal > 0 ? (system.diskUsed / system.diskTotal) * 100 : 0
  const tpsVariant = tps >= 18 ? 'success' as const : tps >= 15 ? 'warning' as const : 'danger' as const

  return (
    <div className="min-h-screen bg-background">
      <Sidebar serverStatus={serverInfo.status} playerCount={serverInfo.playerCount} />
      <main className="pl-64">
        <Header
          title="Dashboard"
          serverStatus={serverInfo.status}
          onStart={() => handleAction('start')}
          onStop={() => handleAction('stop')}
          onRestart={() => handleAction('restart')}
        />
        <div className="p-6 space-y-6">
          <ServerStatusBar serverInfo={{
            status: serverInfo.status,
            uptime: serverInfo.uptimeSeconds,
            pid: serverInfo.pid,
            maxPlayers: 20,
            onlinePlayers: serverInfo.playerCount,
            modpack: 'ATM10',
            startProgress: serverInfo.startProgress,
          }} />

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <MetricsCard title="CPU" value={`${system.cpu}%`} icon={Cpu} percentage={system.cpu} />
            <MetricsCard title="RAM Sistema" value={`${system.ramUsed}/${system.ramTotal} GB`} icon={MemoryStick} percentage={ramPercent} />
            <MetricsCard title="Heap JVM" value={`${heapUsedGb}/${heapMaxGb} GB`} subtitle={jvm.gcCount > 0 ? `GC: ${jvm.gcCount}x (${(jvm.gcTimeMs / 1000).toFixed(1)}s)` : undefined} icon={MemoryStick} percentage={jvm.heapPercent} />
            <MetricsCard title="Disco" value={`${system.diskUsed}/${system.diskTotal} GB`} icon={HardDrive} percentage={diskPercent} />
            <MetricsCard title="TPS" value={tps >= 0 ? `${tps}` : 'N/A'} subtitle="Ticks por segundo" icon={Gauge} variant={tps >= 0 ? tpsVariant : 'default'} />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <Terminal logs={logs} onSendCommand={handleSendCommand} onClear={() => setLogs([])} compact disabled={serverInfo.status !== 'running'} />
            </div>
            <div className="space-y-6">
              <PlayerList players={serverInfo.players.map(name => ({ name }))} maxPlayers={20} />
              <Card className="bg-card border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Activity className="h-4 w-4" />
                    Processo Java
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">PID</span>
                    <span className="font-mono text-foreground">{proc.pid ?? '—'}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Uptime</span>
                    <span className="text-foreground">{formatUptime(proc.uptimeSeconds)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Heap</span>
                    <span className="text-foreground">{heapUsedGb} / {heapMaxGb} GB</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">CPU</span>
                    <span className="text-foreground">{proc.cpuPercent}%</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">GC</span>
                    <span className="text-foreground">{jvm.gcCount}x ({(jvm.gcTimeMs / 1000).toFixed(1)}s)</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
