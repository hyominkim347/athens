import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { FlowNodeData } from "../../../types/flow";
import { colors } from "../../../styles/tokens";

export function TaskNode({ data, selected }: NodeProps) {
  const d = data as FlowNodeData;
  return (
    <div
      style={{
        background: "#fff",
        border: selected ? `2px solid ${colors.accent}` : `1px solid ${colors.divider}`,
        borderRadius: 10,
        padding: "12px 18px",
        minWidth: 140,
        boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
      }}
    >
      <div style={{ fontSize: 11, color: colors.textSecondary }}>Task</div>
      <div style={{ fontSize: 13, color: colors.text, fontWeight: 500 }}>
        {d.label || d.description?.slice(0, 30) || "Untitled Task"}
      </div>
      <Handle type="target" position={Position.Top} />
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}
