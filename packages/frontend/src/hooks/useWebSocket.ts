import { useState, useEffect, useRef, useCallback } from 'react'

interface WebSocketMessage {
  type: string
  data: any
}

interface UseWebSocketReturn {
  sendMessage: (message: WebSocketMessage) => void
  lastMessage: WebSocketMessage | null
  readyState: number
  connect: () => void
  disconnect: () => void
}

export const useWebSocket = (url: string): UseWebSocketReturn => {
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null)
  const [readyState, setReadyState] = useState<number>(WebSocket.CONNECTING)
  const ws = useRef<WebSocket | null>(null)

  const connect = useCallback(() => {
    try {
      ws.current = new WebSocket(url)

      ws.current.onopen = () => {
        setReadyState(WebSocket.OPEN)
      }

      ws.current.onclose = () => {
        setReadyState(WebSocket.CLOSED)
      }

      ws.current.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data)
          setLastMessage(message)
        } catch {
          // Invalid message format
        }
      }

      ws.current.onerror = () => {
        setReadyState(WebSocket.CLOSED)
      }
    } catch {
      setReadyState(WebSocket.CLOSED)
    }
  }, [url])

  const disconnect = useCallback(() => {
    if (ws.current) {
      ws.current.close()
      ws.current = null
    }
  }, [])

  const sendMessage = useCallback((message: WebSocketMessage) => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(message))
    } else {
      // console.warn('WebSocket is not connected')
    }
  }, [])

  useEffect(() => {
    return () => {
      disconnect()
    }
  }, [disconnect])

  useEffect(() => {
    connect()
  }, [connect])

  return {
    sendMessage,
    lastMessage,
    readyState,
    connect,
    disconnect,
  }
}