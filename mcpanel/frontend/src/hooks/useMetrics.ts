import { useState, useCallback } from 'react'
import { useWebSocket } from './useWebSocket'

interface SystemMetrics {
  cpu: number
  ramUsed: number
  ramTotal: number
  diskUsed: number
  diskTotal: number
}

interface ProcessMetrics {
  pid: number | null
  cpuPercent: number
  ramMb: number
  uptimeSeconds: number
}

interface JvmMetrics {
  heapUsedMb: number
  heapMaxMb: number
  heapPercent: number
  gcCount: number
  gcTimeMs: number
}

interface PlayerInfo {
  name: string
}

export interface AllMetrics {
  system: SystemMetrics
  process: ProcessMetrics
  jvm: JvmMetrics
  players: PlayerInfo[]
  tps: number
}

const DEFAULT_METRICS: AllMetrics = {
  system: { cpu: 0, ramUsed: 0, ramTotal: 0, diskUsed: 0, diskTotal: 0 },
  process: { pid: null, cpuPercent: 0, ramMb: 0, uptimeSeconds: 0 },
  jvm: { heapUsedMb: 0, heapMaxMb: 0, heapPercent: 0, gcCount: 0, gcTimeMs: 0 },
  players: [],
  tps: -1,
}

export function useMetrics() {
  const [metrics, setMetrics] = useState<AllMetrics>(DEFAULT_METRICS)

  const handleMessage = useCallback((data: unknown) => {
    const msg = data as { type: string; data: AllMetrics }
    if (msg.type === 'metrics') {
      setMetrics(msg.data)
    }
  }, [])

  const { isConnected } = useWebSocket('/ws/metrics', {
    onMessage: handleMessage,
  })

  return { ...metrics, isConnected }
}
