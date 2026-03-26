import { Card, CardContent, CardHeader, CardTitle } from '../ui/card'
import { cn } from '../../lib/utils'
import type { LucideIcon } from 'lucide-react'

interface MetricsCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon?: LucideIcon
  percentage?: number
  className?: string
  variant?: 'default' | 'success' | 'warning' | 'danger'
}

export function MetricsCard({
  title,
  value,
  subtitle,
  icon: Icon,
  percentage,
  className,
  variant = 'default'
}: MetricsCardProps) {
  const getVariantColor = () => {
    switch (variant) {
      case 'success': return 'text-primary'
      case 'warning': return 'text-warning'
      case 'danger': return 'text-destructive'
      default: return 'text-foreground'
    }
  }

  const getProgressColor = () => {
    if (percentage === undefined) return 'bg-primary'
    if (percentage > 80) return 'bg-destructive'
    if (percentage > 60) return 'bg-warning'
    return 'bg-primary'
  }

  return (
    <Card className={cn("bg-card border-border", className)}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
      </CardHeader>
      <CardContent>
        <div className={cn("text-2xl font-bold", getVariantColor())}>
          {value}
        </div>
        {subtitle && (
          <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
        )}
        {percentage !== undefined && (
          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={cn("h-full rounded-full transition-all", getProgressColor())}
                style={{ width: `${Math.min(percentage, 100)}%` }}
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
