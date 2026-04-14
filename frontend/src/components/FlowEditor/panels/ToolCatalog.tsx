import { useEffect, useState } from "react";
import { toolsApi } from "../../../api/client";
import { useFlowStore } from "../../../stores/flowStore";
import { colors, spacing } from "../../../styles/tokens";
import type { ToolInfo } from "../../../types/flow";

export function ToolCatalog() {
  const [tools, setTools] = useState<ToolInfo[]>([]);
  const { selectedNodeId, nodes, updateNodeData } = useFlowStore();

  useEffect(() => {
    toolsApi.catalog().then(setTools).catch(() => {});
  }, []);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const isAgentSelected = selectedNode?.type === "agent";
  const agentTools = (selectedNode?.data?.tools as string[]) || [];

  const handleToolClick = (toolType: string) => {
    if (!isAgentSelected || !selectedNodeId) return;
    const current = (selectedNode?.data?.tools as string[]) || [];
    if (current.includes(toolType)) {
      updateNodeData(selectedNodeId, { tools: current.filter((t) => t !== toolType) });
    } else {
      updateNodeData(selectedNodeId, { tools: [...current, toolType] });
    }
  };

  const grouped = tools.reduce<Record<string, ToolInfo[]>>((acc, tool) => {
    (acc[tool.category] ||= []).push(tool);
    return acc;
  }, {});

  return (
    <div style={{ padding: spacing.md, borderTop: `1px solid ${colors.divider}` }}>
      <div style={{ fontSize: 11, color: colors.textSecondary, textTransform: "uppercase", marginBottom: spacing.sm, fontWeight: 500 }}>
        도구 카탈로그
      </div>
      {!isAgentSelected && (
        <div style={{ fontSize: 11, color: colors.textMuted, marginBottom: spacing.sm, lineHeight: 1.5 }}>
          에이전트 노드를 선택한 후 도구를 추가하세요
        </div>
      )}
      {Object.entries(grouped).map(([category, items]) => (
        <div key={category} style={{ marginBottom: spacing.md }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: colors.text, marginBottom: spacing.xs }}>
            {category}
          </div>
          {items.map((tool) => {
            const isActive = agentTools.includes(tool.type);
            return (
              <div
                key={tool.name}
                onClick={() => handleToolClick(tool.type)}
                style={{
                  border: `1px solid ${isActive ? colors.accent : colors.divider}`,
                  background: isActive ? "rgba(103, 58, 183, 0.05)" : "#fff",
                  borderRadius: 8,
                  padding: `${spacing.sm}px 10px`,
                  marginBottom: spacing.xs,
                  cursor: isAgentSelected ? "pointer" : "default",
                  opacity: isAgentSelected ? 1 : 0.5,
                  transition: "border-color 0.15s, background 0.15s",
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 500, color: colors.text }}>{tool.name}</div>
                <div style={{ fontSize: 10, color: colors.textSecondary, marginTop: 2 }}>{tool.description}</div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
