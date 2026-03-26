import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { Users, MoreVertical, Shield, Ban, MessageSquare } from 'lucide-react'

interface Player {
  name: string
  isOp?: boolean
}

interface PlayerListProps {
  players: Player[]
  maxPlayers: number
  onPlayerAction?: (action: string, playerName: string) => void
}

export function PlayerList({ players, maxPlayers, onPlayerAction }: PlayerListProps) {
  return (
    <Card className="bg-card border-border">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Users className="h-4 w-4" />
          Jogadores Online
        </CardTitle>
        <Badge variant="secondary" className="text-xs">
          {players.length}/{maxPlayers}
        </Badge>
      </CardHeader>
      <CardContent>
        {players.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nenhum jogador online
          </p>
        ) : (
          <div className="space-y-2">
            {players.map((player) => (
              <div
                key={player.name}
                className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"
              >
                <div className="flex items-center gap-3">
                  <div className="h-2 w-2 rounded-full bg-success" />
                  <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted text-xs font-medium">
                    {player.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {player.name}
                    </span>
                    {player.isOp && (
                      <Shield className="h-3 w-3 text-primary" />
                    )}
                  </div>
                </div>
                {onPlayerAction && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="gap-2" onClick={() => onPlayerAction('message', player.name)}>
                        <MessageSquare className="h-4 w-4" />
                        Enviar mensagem
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-2" onClick={() => onPlayerAction('op', player.name)}>
                        <Shield className="h-4 w-4" />
                        {player.isOp ? 'Remover OP' : 'Dar OP'}
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-2 text-destructive" onClick={() => onPlayerAction('kick', player.name)}>
                        <Ban className="h-4 w-4" />
                        Kickar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
