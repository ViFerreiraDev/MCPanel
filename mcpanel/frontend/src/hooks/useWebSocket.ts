import { useCallback, useEffect, useRef, useState } from 'react'
import { getWsUrl } from '../lib/api'

interface UseWebSocketOptions {
  onMessage?: (data: unknown) => void
  reconnect?: boolean
  maxRetries?: number
}

interface UseWebSocketReturn {
  sendMessage: (data: unknown) => void
  isConnected: boolean
  reconnectCount: number
}

export function useWebSocket(
  path: string,
  options: UseWebSocketOptions = {},
): UseWebSocketReturn {
  const { onMessage, reconnect = true, maxRetries = 10 } = options
  const [isConnected, setIsConnected] = useState(false)
  const [reconnectCount, setReconnectCount] = useState(0)
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onMessageRef = useRef(onMessage)
  const mountedRef = useRef(true)

  onMessageRef.current = onMessage

  const connect = useCallback(() => {
    if (!mountedRef.current) return

    const url = getWsUrl(path)
    const ws = new WebSocket(url)
    wsRef.current = ws

    ws.onopen = () => {
      if (!mountedRef.current) return
      setIsConnected(true)
      setReconnectCount(0)
    }

    ws.onmessage = (event) => {
      if (!mountedRef.current) return
      try {
        const data = JSON.parse(event.data as string)
        onMessageRef.current?.(data)
      } catch {
        // ignore non-JSON
      }
    }

    ws.onclose = () => {
      if (!mountedRef.current) return
      setIsConnected(false)
      wsRef.current = null

      if (reconnect) {
        setReconnectCount((prev) => {
          const next = prev + 1
          if (next <= maxRetries) {
            const delay = Math.min(1000 * Math.pow(2, prev), 30_000)
            reconnectTimerRef.current = setTimeout(connect, delay)
          }
          return next
        })
      }
    }

    ws.onerror = () => {}
  }, [path, reconnect, maxRetries])

  useEffect(() => {
    mountedRef.current = true
    connect()

    return () => {
      mountedRef.current = false
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current)
      }
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [connect])

  const sendMessage = useCallback((data: unknown) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data))
    }
  }, [])

  return { sendMessage, isConnected, reconnectCount }
}
