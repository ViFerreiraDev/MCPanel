import { Link, useLocation } from 'react-router-dom'
import { cn } from '../../lib/utils'
import {
  LayoutDashboard,
  Terminal,
  FolderOpen,
  Settings,
  Archive,
  Server
} from 'lucide-react'

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/console', label: 'Console', icon: Terminal },
  { href: '/files', label: 'Arquivos', icon: FolderOpen },
  { href: '/configs', label: 'Configurações', icon: Settings },
  { href: '/backups', label: 'Backups', icon: Archive },
]

interface SidebarProps {
  serverStatus?: string
  playerCount?: number
}

export function Sidebar({ serverStatus = 'stopped', playerCount = 0 }: SidebarProps) {
  const location = useLocation()

  const isOnline = serverStatus === 'running'

  return (
    <aside className="fixed left-0 top-0 z-40 flex h-screen w-64 flex-col border-r border-border bg-sidebar">
      {/* Logo */}
      <div className="flex h-16 items-center gap-3 border-b border-border px-6">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
          <Server className="h-5 w-5 text-primary-foreground" />
        </div>
        <div>
          <h1 className="text-lg font-semibold text-sidebar-foreground">MCPanel</h1>
          <p className="text-xs text-muted-foreground">ATM10 Server</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-4">
        {navItems.map((item) => {
          const isActive = location.pathname === item.href
          return (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-primary"
                  : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-border p-4">
        <div className="flex items-center gap-3 rounded-lg bg-muted/50 px-3 py-2">
          <div className={cn(
            "h-2 w-2 rounded-full",
            isOnline ? "bg-success animate-pulse" : "bg-destructive"
          )} />
          <div className="flex-1">
            <p className="text-xs font-medium text-sidebar-foreground">
              Servidor {isOnline ? 'Online' : 'Offline'}
            </p>
            {isOnline && (
              <p className="text-xs text-muted-foreground">{playerCount} jogadores</p>
            )}
          </div>
        </div>
      </div>
    </aside>
  )
}
