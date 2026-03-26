import { useState } from 'react'
import { Button } from '../ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { Play, Square, RotateCcw, User, OctagonX } from 'lucide-react'
import { clearToken } from '../../lib/api'

type ServerStatus = 'stopped' | 'starting' | 'running' | 'stopping'

interface HeaderProps {
  title: string
  serverStatus: ServerStatus
  onStart?: () => void
  onStop?: () => void
  onRestart?: () => void
}

export function Header({
  title,
  serverStatus,
  onStart,
  onStop,
  onRestart
}: HeaderProps) {
  const [showAbortModal, setShowAbortModal] = useState(false)
  const isRunning = serverStatus === 'running'
  const isStarting = serverStatus === 'starting'
  const isStopping = serverStatus === 'stopping'

  function handleLogout() {
    clearToken()
    window.location.href = '/login'
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-6 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <h2 className="text-xl font-semibold text-foreground">{title}</h2>

      <div className="flex items-center gap-3">
        {/* Server Controls */}
        <div className="flex items-center gap-2">
          {!isRunning && !isStarting && (
            <Button
              onClick={onStart}
              size="sm"
              className="gap-2 bg-primary hover:bg-primary/90"
            >
              <Play className="h-4 w-4" />
              Iniciar
            </Button>
          )}

          {isRunning && (
            <>
              <Button
                onClick={onRestart}
                size="sm"
                variant="secondary"
                className="gap-2"
              >
                <RotateCcw className="h-4 w-4" />
                Reiniciar
              </Button>
              <Button
                onClick={onStop}
                size="sm"
                variant="destructive"
                className="gap-2"
              >
                <Square className="h-4 w-4" />
                Parar
              </Button>
            </>
          )}

          {isStarting && (
            <>
              <Button size="sm" variant="secondary" disabled className="gap-2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Iniciando...
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="gap-2"
                onClick={() => setShowAbortModal(true)}
              >
                <OctagonX className="h-4 w-4" />
                Abortar
              </Button>
            </>
          )}

          {isStopping && (
            <Button size="sm" variant="secondary" disabled className="gap-2">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              Parando...
            </Button>
          )}
        </div>

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full">
              <User className="h-5 w-5" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem>Perfil</DropdownMenuItem>
            <DropdownMenuItem>Configurações</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onClick={handleLogout}>Sair</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={showAbortModal} onOpenChange={setShowAbortModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abortar inicialização?</DialogTitle>
            <DialogDescription>
              O servidor está carregando. Tem certeza que deseja forçar o encerramento? Isso pode corromper dados se o mundo estiver sendo carregado.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAbortModal(false)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setShowAbortModal(false)
                onStop?.()
              }}
            >
              Sim, abortar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  )
}
