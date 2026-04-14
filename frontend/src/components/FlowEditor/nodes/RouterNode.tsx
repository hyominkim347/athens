import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { FlowNodeData } from "../../../types/flow";
import { colors } from "../../../styles/tokens";

export function RouterNode({ data, selected }: NodeProps) {
  const d = data as FlowNodeData;
  return (
    <div
      style={{
        background: colors.warning + "15",
        border: selected ? `2px solid ${colors.warning}` : `1px solid ${colors.warning}55`,
        borderRadius: 10,
        padding: "12px 18px",
        minWidth: 140,
        boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
      }}
    >
      <div style={{ fontSize: 11, color: colors.warning }}>Router</div>
      <div style={{ fontSize: 13, color: colors.text, fontWeight: 500 }}>
        {d.label || "조건 분기"}
      </div>
      <div style={{ fontSize: 10, color: colors.textSecondary, marginTop: 2 }}>
        {d.condition ? `조건: ${(d.condition as string).slice(0, 30)}` : "조건을 설정하세요"}
      </div>
      <Handle type="target" position={Position.Top} />
      <Handle type="source" position={Position.Bottom} id="true" style={{ left: "30%" }} />
      <Handle type="source" position={Position.Bottom} id="false" style={{ left: "70%" }} />
    </div>
  );
}
