import { useEffect, useState, useCallback } from "react";
import { FlowEditor } from "./components/FlowEditor/FlowEditor";
import { PropertiesPanel } from "./components/FlowEditor/panels/PropertiesPanel";
import { ToolCatalog } from "./components/FlowEditor/panels/ToolCatalog";
import { KnowledgePanel } from "./components/FlowEditor/panels/KnowledgePanel";
import { TopBar } from "./components/FlowEditor/TopBar";
import { ExecutionView } from "./components/ExecutionView/ExecutionView";
import { ExecutionHistory } from "./components/ExecutionView/ExecutionHistory";
import { ChatPanel } from "./components/ChatPanel/ChatPanel";
import { LoginPage } from "./components/Auth/LoginPage";
import { useFlowStore } from "./stores/flowStore";
import { useWebSocket } from "./hooks/useWebSocket";
import { supabase } from "./lib/supabase";
import { colors } from "./styles/tokens";
import type { Session } from "@supabase/supabase-js";

export default function App() {
  const { setNodes, setEdges } = useFlowStore();
  const crew = useFlowStore((s) => s.crew);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"editor" | "execution">("editor");
  const [executionId, setExecutionId] = useState<string | null>(null);

  useEffect(() => {
    try {
      supabase.auth.getSession().then(({ data: { session } }) => {
        setSession(session);
        setLoading(false);
      }).catch(() => {
        setLoading(false);
      });

      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        setSession(session);
      });

      return () => subscription.unsubscribe();
    } catch {
      // Supabase not available in dev
      setLoading(false);
    }
  }, []);

  const handleWsMessage = useCallback((msg: Record<string, unknown>) => {
    const chatHandler = (window as any).__chatPanelOnMessage;
    if (msg.type === "chat_token" || msg.type === "chat_done") {
      chatHandler?.(msg);
    } else if (msg.type === "exec_status" || msg.type === "exec_log" || msg.type === "exec_complete") {
      const execHandler = (window as any).__execViewOnMessage;
      execHandler?.(msg);
    } else if (msg.type === "error") {
      // Route errors to both handlers — let each decide relevance
      chatHandler?.(msg);
      const execHandler = (window as any).__execViewOnMessage;
      execHandler?.(msg);
    }
  }, []);

  const wsToken = session?.access_token || "";
  console.log("[App] WS token:", JSON.stringify(wsToken), "DEV:", import.meta.env.DEV);
  const { send, status } = useWebSocket({
    token: wsToken,
    onMessage: handleWsMessage,
  });
  console.log("[App] WS status:", status);

  const handleExecutionStart = (id: string) => {
    setExecutionId(id);
    setActiveTab("execution");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: colors.bg, color: colors.textMuted }}>
        Loading...
      </div>
    );
  }

  const isDev = import.meta.env.DEV;
  if (!session && !isDev) {
    return <LoginPage onLogin={() => {}} />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: colors.bg }}>
      <TopBar onExecutionStart={handleExecutionStart} onLogout={handleLogout} wsSend={send} />

      <div style={{ background: colors.panel, borderBottom: `1px solid ${colors.divider}`, padding: "0 16px", display: "flex" }}>
        <div
          onClick={() => setActiveTab("editor")}
          style={{
            padding: "8px 16px",
            color: activeTab === "editor" ? colors.accent : colors.textMuted,
            borderBottom: activeTab === "editor" ? `2px solid ${colors.accent}` : "2px solid transparent",
            fontSize: 13,
            fontWeight: 500,
            cursor: "pointer",
          }}
        >
          Visual Editor
        </div>
        <div
          onClick={() => setActiveTab("execution")}
          style={{
            padding: "8px 16px",
            color: activeTab === "execution" ? colors.accent : colors.textMuted,
            borderBottom: activeTab === "execution" ? `2px solid ${colors.accent}` : "2px solid transparent",
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          Execution
        </div>
      </div>

      <div style={{ flex: 1, display: "flex" }}>
        {activeTab === "editor" ? (
          <>
            <div style={{ borderRight: `1px solid ${colors.divider}` }}>
              <ChatPanel send={send} status={status} />
            </div>
            <div style={{ flex: 1 }}>
              <FlowEditor />
            </div>
            <div style={{ width: 240, background: colors.panel, borderLeft: `1px solid ${colors.divider}`, overflowY: "auto" }}>
              <PropertiesPanel />
              <ToolCatalog />
              <KnowledgePanel />
            </div>
          </>
        ) : (
          <div style={{ flex: 1, overflow: "auto" }}>
            {executionId ? (
              <ExecutionView executionId={executionId} onBack={() => setExecutionId(null)} />
            ) : crew ? (
              <ExecutionHistory crewId={crew.id} onSelect={(exec) => setExecutionId(exec.id)} />
            ) : (
              <div style={{ padding: 24, color: colors.textMuted, fontSize: 13 }}>
                먼저 Crew를 저장하고 실행하세요
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
