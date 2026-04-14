import { useState } from "react";
import { crewsApi } from "../../api/client";
import { useFlowStore } from "../../stores/flowStore";
import { colors, spacing } from "../../styles/tokens";
import { InputDialog } from "./InputDialog";

interface TopBarProps {
  onExecutionStart: (executionId: string) => void;
  onLogout: () => void;
  wsSend: (msg: Record<string, unknown>) => void;
}

export function TopBar({ onExecutionStart, onLogout, wsSend }: TopBarProps) {
  const { crew, nodes, edges, setCrew, addNode } = useFlowStore();
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [processType, setProcessType] = useState("sequential");
  const [showInputDialog, setShowInputDialog] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const flowJson = {
        nodes: nodes.map((n) => ({ id: n.id, type: n.type!, position: n.position, data: n.data })),
        edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target })),
      };

      if (crew) {
        const updated = await crewsApi.update(crew.id, { flow_json: flowJson, process_type: processType });
        setCrew(updated);
      } else {
        const created = await crewsApi.create({ name: "Untitled Crew" });
        const updated = await crewsApi.update(created.id, { flow_json: flowJson, process_type: processType });
        setCrew(updated);
      }
    } finally {
      setSaving(false);
    }
  };

  const extractVariables = (): string[] => {
    const vars = new Set<string>();
    nodes.filter((n) => n.type === "task").forEach((n) => {
      const desc = (n.data.description as string) || "";
      const matches = desc.matchAll(/\{(\w+)\}/g);
      for (const m of matches) vars.add(m[1]);
    });
    return [...vars];
  };

  const handleRun = async () => {
    let activeCrew = crew;
    if (!activeCrew) {
      await handleSave();
      activeCrew = useFlowStore.getState().crew;
    }
    if (!activeCrew) return;

    const vars = extractVariables();
    if (vars.length > 0) {
      setShowInputDialog(true);
      return;
    }

    setRunning(true);
    wsSend({ type: "execute", crew_id: activeCrew.id });
    onExecutionStart(activeCrew.id);
    setRunning(false);
  };

  const handleRunWithInputs = (inputs: Record<string, string>) => {
    setShowInputDialog(false);
    const activeCrew = useFlowStore.getState().crew;
    if (!activeCrew) return;
    setRunning(true);
    wsSend({ type: "execute", crew_id: activeCrew.id, inputs });
    onExecutionStart(activeCrew.id);
    setRunning(false);
  };

  const buttonStyle = (bg: string, color: string) => ({
    background: bg,
    color,
    border: `1px solid ${colors.divider}`,
    borderRadius: 6,
    padding: `${spacing.xs}px ${spacing.md}px`,
    cursor: "pointer",
    fontSize: 12,
  });

  return (
    <header
      style={{
        background: colors.panel,
        borderBottom: `1px solid ${colors.divider}`,
        padding: `${spacing.sm}px ${spacing.lg}px`,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: spacing.lg }}>
        <span style={{ fontWeight: "bold", color: colors.accent, fontSize: 15 }}>Athens</span>
        <span style={{ color: colors.text, borderLeft: `1px solid ${colors.divider}`, paddingLeft: spacing.lg, fontSize: 13 }}>
          {crew?.name || "Untitled Crew"}
        </span>
        <select
          value={processType}
          onChange={(e) => setProcessType(e.target.value)}
          style={{ border: `1px solid ${colors.divider}`, borderRadius: 6, padding: "4px 8px", fontSize: 11, background: "#fff" }}
        >
          <option value="sequential">Sequential</option>
          <option value="hierarchical">Hierarchical</option>
        </select>
      </div>

      <div style={{ display: "flex", gap: spacing.sm, alignItems: "center" }}>
        <button onClick={() => addNode("agent", {})} style={buttonStyle(colors.card, colors.accent)}>
          + Agent
        </button>
        <button onClick={() => addNode("task", {})} style={buttonStyle(colors.card, colors.success)}>
          + Task
        </button>
        <button onClick={() => addNode("router", {})} style={buttonStyle(colors.card, colors.warning)}>
          + Router
        </button>

        <div style={{ width: 1, height: 20, background: colors.divider }} />

        <button onClick={handleSave} disabled={saving} style={buttonStyle("transparent", colors.text)}>
          {saving ? "저장 중..." : "저장"}
        </button>
        <button onClick={handleRun} disabled={running} style={buttonStyle(colors.accent, "white")}>
          {running ? "실행 중..." : "▶ 실행"}
        </button>

        <div style={{ width: 1, height: 20, background: colors.divider }} />

        <button onClick={onLogout} style={buttonStyle("transparent", colors.textMuted)}>
          로그아웃
        </button>
      </div>
      {showInputDialog && (
        <InputDialog
          variables={extractVariables()}
          onSubmit={handleRunWithInputs}
          onCancel={() => setShowInputDialog(false)}
        />
      )}
    </header>
  );
}
