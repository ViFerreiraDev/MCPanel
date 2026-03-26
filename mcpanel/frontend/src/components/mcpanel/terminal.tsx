import { useState, useRef, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import { Input } from '../ui/input'
import { Button } from '../ui/button'
import { Terminal as TerminalIcon, Send, Trash2 } from 'lucide-react'
import { cn } from '../../lib/utils'

interface LogEntry {
  id: string
  timestamp: Date
  level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG'
  message: string
}

interface TerminalProps {
  logs: LogEntry[]
  onSendCommand: (command: string) => void
  onClear?: () => void
  className?: string
  compact?: boolean
  disabled?: boolean
}

export function Terminal({
  logs,
  onSendCommand,
  onClear,
  className,
  compact = false,
  disabled = false
}: TerminalProps) {
  const [command, setCommand] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [logs])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (command.trim()) {
      onSendCommand(command)
      setCommand('')
    }
  }

  const formatTimestamp = (date: Date) => {
    return date.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
  }

  const getLevelColor = (level: LogEntry['level']) => {
    switch (level) {
      case 'ERROR': return 'text-destructive'
      case 'WARN': return 'text-warning'
      case 'DEBUG': return 'text-muted-foreground'
      default: return 'text-foreground'
    }
  }

  return (
    <Card className={cn("flex flex-col bg-card border-border", className)}>
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <TerminalIcon className="h-4 w-4" />
          Console do Servidor
        </CardTitle>
        {onClear && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="h-8 gap-2 text-muted-foreground hover:text-foreground"
          >
            <Trash2 className="h-4 w-4" />
            Limpar
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3 pt-0">
        {/* Log Output */}
        <div
          ref={scrollRef}
          className={cn(
            "flex-1 overflow-y-auto rounded-lg bg-muted/30 p-4 font-mono text-sm",
            compact ? "max-h-[300px]" : "min-h-[400px]"
          )}
        >
          {logs.length === 0 ? (
            <p className="text-muted-foreground">Aguardando logs do servidor...</p>
          ) : (
            <div className="space-y-1">
              {logs.map((log) => (
                <div key={log.id} className="flex gap-2">
                  <span className="text-muted-foreground shrink-0">
                    [{formatTimestamp(log.timestamp)}]
                  </span>
                  <span className={cn("break-all", getLevelColor(log.level))}>
                    {log.message}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Command Input */}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-mono">
              {'>'}
            </span>
            <Input
              ref={inputRef}
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder={disabled ? "Servidor offline" : "/say Olá jogadores!"}
              disabled={disabled}
              className="pl-7 font-mono bg-muted/50 border-border"
            />
          </div>
          <Button type="submit" size="icon" className="shrink-0" disabled={disabled || !command.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export type { LogEntry }
