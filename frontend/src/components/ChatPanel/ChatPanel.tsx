import { useState, useRef, useEffect, useCallback } from "react";
import { ChatMessage } from "./ChatMessage";
import { useFlowStore } from "../../stores/flowStore";
import { colors, fonts, spacing } from "../../styles/tokens";
import type { ChatMessage as ChatMessageType, NodeAction } from "../../types/flow";
import type { WsStatus } from "../../hooks/useWebSocket";

interface ChatPanelProps {
  send: (msg: Record<string, unknown>) => void;
  status: WsStatus;
}

export function ChatPanel({ send, status }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageType[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamContent, setStreamContent] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { nodes, applyActions } = useFlowStore();

  const scrollToBottom = () => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamContent]);

  const handleSend = () => {
    if (!input.trim() || streaming || status !== "connected") return;

    const userMsg: ChatMessageType = {
      id: crypto.randomUUID(),
      role: "user",
      content: input.trim(),
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setStreaming(true);
    setStreamContent("");

    const canvas = nodes.map((n) => ({
      id: n.id,
      type: n.type,
      ...(n.type === "agent"
        ? { role: n.data.role, goal: n.data.goal }
        : { description: n.data.description }),
    }));

    send({
      type: "chat",
      message: input.trim(),
      canvas,
      history: messages.slice(-20).map((m) => ({ role: m.role, content: m.content })),
    });

    setInput("");
  };

  const handleWsMessage = useCallback(
    (msg: Record<string, unknown>) => {
      if (msg.type === "chat_token") {
        setStreamContent((prev) => prev + (msg.token as string));
      } else if (msg.type === "chat_done") {
        const actions = (msg.actions as NodeAction[]) || [];
        const content = (msg.content as string) || streamContent;

        const assistantMsg: ChatMessageType = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: content || (actions.length > 0 ? `${actions.length}개 노드 작업을 수행했습니다.` : ""),
          actions: actions.length > 0 ? actions : undefined,
          createdAt: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMsg]);
        setStreaming(false);
        setStreamContent("");

        if (actions.length > 0) {
          applyActions(actions);
        }
      } else if (msg.type === "error") {
        const errorMsg: ChatMessageType = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `⚠️ ${msg.message as string}`,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errorMsg]);
        setStreaming(false);
        setStreamContent("");
      }
    },
    [applyActions, streamContent]
  );

  useEffect(() => {
    (window as any).__chatPanelOnMessage = handleWsMessage;
    return () => {
      delete (window as any).__chatPanelOnMessage;
    };
  }, [handleWsMessage]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const statusColors: Record<WsStatus, string> = {
    connected: colors.success,
    connecting: colors.warning,
    reconnecting: colors.error,
    disconnected: colors.error,
  };

  const statusLabels: Record<WsStatus, string> = {
    connected: "연결됨",
    connecting: "연결 중...",
    reconnecting: "재연결 중...",
    disconnected: "연결 끊김",
  };

  return (
    <div
      style={{
        width: 320,
        minWidth: 280,
        maxWidth: 360,
        background: colors.panelBg,
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      <div
        style={{
          padding: `${spacing.sm}px ${spacing.md}px`,
          borderBottom: `1px solid ${colors.divider}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ color: colors.textSecondary, fontSize: 11, textTransform: "uppercase", fontWeight: 500 }}>
          AI Assistant
        </span>
        <span
          style={{
            fontSize: 10,
            color: statusColors[status],
            display: "flex",
            alignItems: "center",
            gap: 4,
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: statusColors[status],
              display: "inline-block",
            }}
          />
          {statusLabels[status]}
        </span>
      </div>

      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: spacing.md }}>
        {messages.length === 0 && !streaming && (
          <div
            style={{
              textAlign: "center",
              color: colors.textMuted,
              fontSize: 13,
              marginTop: 40,
              lineHeight: 1.6,
            }}
          >
            AI에게 에이전트를 만들어달라고 해보세요
            <br />
            <span style={{ fontSize: 11, color: colors.textSecondary }}>
              예: "고객지원 자동화 만들어줘"
            </span>
          </div>
        )}
        {messages.map((msg) => (
          <ChatMessage key={msg.id} message={msg} />
        ))}
        {streaming && streamContent && (
          <div
            style={{
              background: colors.chatBubbleAi,
              color: colors.text,
              padding: `${spacing.sm}px ${spacing.md}px`,
              borderRadius: 8,
              fontSize: 13,
              fontFamily: fonts.base,
              whiteSpace: "pre-wrap",
            }}
          >
            {streamContent}
            <span style={{ animation: "blink 1s infinite" }}>▊</span>
          </div>
        )}
        {streaming && !streamContent && (
          <div style={{ color: colors.textMuted, fontSize: 12 }}>⋯</div>
        )}
      </div>

      <div style={{ padding: spacing.sm, borderTop: `1px solid ${colors.divider}` }}>
        <div style={{ display: "flex", gap: spacing.xs }}>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={streaming || status !== "connected"}
            placeholder={streaming ? "응답 중..." : "메시지를 입력하세요..."}
            rows={1}
            style={{
              flex: 1,
              background: colors.card,
              color: colors.text,
              border: "none",
              borderRadius: 6,
              padding: `${spacing.sm}px ${spacing.md}px`,
              fontSize: 13,
              fontFamily: fonts.base,
              resize: "none",
              outline: "none",
            }}
          />
          {streaming ? (
            <button
              onClick={() => {
                setStreaming(false);
                setStreamContent("");
              }}
              style={{
                background: colors.error,
                color: "white",
                border: "none",
                borderRadius: 6,
                padding: `${spacing.sm}px ${spacing.md}px`,
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              Stop
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!input.trim() || status !== "connected"}
              style={{
                background: colors.accent,
                color: "white",
                border: "none",
                borderRadius: 6,
                padding: `${spacing.sm}px ${spacing.md}px`,
                cursor: "pointer",
                fontSize: 12,
                opacity: !input.trim() || status !== "connected" ? 0.5 : 1,
              }}
            >
              →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
