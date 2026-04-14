import { useEffect, useRef, useCallback, useState } from "react";

export type WsStatus = "connecting" | "connected" | "disconnected" | "reconnecting";

interface UseWebSocketOptions {
  token: string;
  onMessage: (msg: Record<string, unknown>) => void;
}

export function useWebSocket({ token, onMessage }: UseWebSocketOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<WsStatus>("disconnected");
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  useEffect(() => {
    const effectiveToken = token || (import.meta.env.DEV ? "dev-token" : "");
    if (!effectiveToken) {
      setStatus("disconnected");
      return;
    }

    let cancelled = false;
    let retries = 0;
    const maxRetries = 10;

    function connect() {
      if (cancelled) return;
      console.log("[WS] connect() called, effectiveToken:", effectiveToken);
      const sessionId = crypto.randomUUID();
      const wsUrl = import.meta.env.VITE_WS_URL
        || (import.meta.env.DEV ? "ws://localhost:8000" : `${location.protocol === "https:" ? "wss:" : "ws:"}//${location.host}`);
      const ws = new WebSocket(`${wsUrl}/ws/${sessionId}`);
      wsRef.current = ws;
      setStatus("connecting");

      ws.onopen = () => {
        if (cancelled) { ws.close(); return; }
        ws.send(JSON.stringify({ type: "auth", token: effectiveToken }));
        setStatus("connected");
        retries = 0;
      };

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === "auth_ok") return;
          onMessageRef.current(msg);
        } catch {
          // Ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        setStatus("disconnected");
        if (retries < maxRetries) {
          const delay = Math.min(1000 * 2 ** retries, 30000);
          retries++;
          setStatus("reconnecting");
          setTimeout(connect, delay);
        }
      };

      ws.onerror = () => ws.close();
    }

    connect();

    return () => {
      cancelled = true;
      wsRef.current?.close();
      wsRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = useCallback((msg: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  return { send, status };
}
