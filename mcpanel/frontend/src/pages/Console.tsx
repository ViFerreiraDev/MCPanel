import { useState, useCallback } from 'react'
import { Sidebar } from '../components/mcpanel/sidebar'
import { Header } from '../components/mcpanel/header'
import { Terminal, type LogEntry } from '../components/mcpanel/terminal'
import { ServerStatusBar } from '../components/mcpanel/server-status'
import { PlayerList } from '../components/mcpanel/player-list'
import { useWebSocket } from '../hooks/useWebSocket'

type ServerStatus = 'stopped' | 'starting' | 'running' | 'stopping'

interface ServerInfo {
  status: ServerStatus
  pid: number | null
  uptimeSeconds: number
  playerCount: number
  players: string[]
  startProgress?: { percent: number; label: string }
}

export default function Console() {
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
        setLogs((prev) => [...prev.slice(-500), {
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

  const handleAction = (action: string) => sendMessage({ type: 'action', data: action })
  const handleSendCommand = (cmd: string) => sendMessage({ type: 'command', data: cmd })

  return (
    <div className="h-screen overflow-hidden bg-background">
      <Sidebar serverStatus={serverInfo.status} playerCount={serverInfo.playerCount} />
      <main className="pl-64 h-full flex flex-col">
        <Header
          title="Console"
          serverStatus={serverInfo.status}
          onStart={() => handleAction('start')}
          onStop={() => handleAction('stop')}
          onRestart={() => handleAction('restart')}
        />
        <div className="p-6 space-y-6 flex-1 min-h-0 flex flex-col">
          <ServerStatusBar serverInfo={{
            status: serverInfo.status,
            uptime: serverInfo.uptimeSeconds,
            pid: serverInfo.pid,
            maxPlayers: 20,
            onlinePlayers: serverInfo.playerCount,
            modpack: 'ATM10',
            startProgress: serverInfo.startProgress,
          }} />

          <div className="grid gap-6 lg:grid-cols-4 flex-1 min-h-0">
            <div className="lg:col-span-3 min-h-0">
              <Terminal
                logs={logs}
                onSendCommand={handleSendCommand}
                onClear={() => setLogs([])}
                className="h-full"
                disabled={serverInfo.status !== 'running'}
              />
            </div>
            <div className="min-h-0 overflow-auto">
              <PlayerList
                players={serverInfo.players.map(name => ({ name }))}
                maxPlayers={20}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
