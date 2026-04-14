import { useFlowStore } from "../../../stores/flowStore";

let nodeIdCounter = 100;

export function NodePalette() {
  const { nodes, setNodes } = useFlowStore();

  const addNode = (type: "agent" | "task") => {
    const id = `${type}-${++nodeIdCounter}`;
    const newNode = {
      id,
      type,
      position: { x: 250, y: nodes.length * 120 + 50 },
      data:
        type === "agent"
          ? { role: "", goal: "", backstory: "", llm: "gpt-4o" }
          : { description: "", expected_output: "", label: "" },
    };
    setNodes([...nodes, newNode as any]);
  };

  return (
    <div style={{ width: 220, background: "#fff", borderRight: "1px solid #e5e7eb", padding: 12, overflowY: "auto" }}>
      <div style={{ fontSize: 11, color: "#6b7280", textTransform: "uppercase", marginBottom: 12 }}>노드 추가</div>
      <button onClick={() => addNode("agent")} style={{ display: "block", width: "100%", background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 8, padding: "10px 12px", marginBottom: 8, cursor: "pointer", textAlign: "left" }}>
        <div style={{ color: "#3b82f6", fontSize: 13, fontWeight: 500 }}>Agent</div>
        <div style={{ color: "#9ca3af", fontSize: 11 }}>AI 에이전트 노드</div>
      </button>
      <button onClick={() => addNode("task")} style={{ display: "block", width: "100%", background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 8, padding: "10px 12px", cursor: "pointer", textAlign: "left" }}>
        <div style={{ color: "#10b981", fontSize: 13, fontWeight: 500 }}>Task</div>
        <div style={{ color: "#9ca3af", fontSize: 11 }}>작업 정의</div>
      </button>
    </div>
  );
}
