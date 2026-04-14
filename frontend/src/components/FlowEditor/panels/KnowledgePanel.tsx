import { useEffect, useState, useCallback } from "react";
import { useFlowStore } from "../../../stores/flowStore";
import { colors, spacing } from "../../../styles/tokens";

interface KnowledgeSource {
  id: string;
  name: string;
  file_type: string;
  file_path: string;
  size_bytes: number;
}

export function KnowledgePanel() {
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [uploading, setUploading] = useState(false);
  const { selectedNodeId, nodes, updateNodeData } = useFlowStore();

  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const isAgentSelected = selectedNode?.type === "agent";
  const agentKnowledge = (selectedNode?.data?.knowledge_sources as string[]) || [];

  const fetchSources = useCallback(() => {
    fetch("/api/knowledge/sources")
      .then((r) => r.json())
      .then(setSources)
      .catch(() => {});
  }, []);

  useEffect(() => { fetchSources(); }, [fetchSources]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const resp = await fetch("/api/knowledge/upload", { method: "POST", body: formData });
      if (resp.ok) fetchSources();
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleToggle = (filePath: string) => {
    if (!isAgentSelected || !selectedNodeId) return;
    const current = (selectedNode?.data?.knowledge_sources as string[]) || [];
    if (current.includes(filePath)) {
      updateNodeData(selectedNodeId, { knowledge_sources: current.filter((p) => p !== filePath) });
    } else {
      updateNodeData(selectedNodeId, { knowledge_sources: [...current, filePath] });
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/knowledge/sources/${id}`, { method: "DELETE" });
    fetchSources();
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  };

  return (
    <div style={{ padding: spacing.md, borderTop: `1px solid ${colors.divider}` }}>
      <div style={{ fontSize: 11, color: colors.textSecondary, textTransform: "uppercase", marginBottom: spacing.sm, fontWeight: 500 }}>
        지식 소스
      </div>

      <label
        style={{
          display: "block",
          textAlign: "center",
          border: `1px dashed ${colors.divider}`,
          borderRadius: 8,
          padding: `${spacing.sm}px`,
          marginBottom: spacing.sm,
          cursor: "pointer",
          fontSize: 11,
          color: colors.textSecondary,
        }}
      >
        {uploading ? "업로드 중..." : "+ 파일 업로드 (txt, pdf, csv)"}
        <input type="file" accept=".txt,.md,.pdf,.csv" onChange={handleUpload} style={{ display: "none" }} />
      </label>

      {!isAgentSelected && sources.length > 0 && (
        <div style={{ fontSize: 11, color: colors.textMuted, marginBottom: spacing.sm }}>
          에이전트를 선택하면 지식을 연결할 수 있습니다
        </div>
      )}

      {sources.map((source) => {
        const isActive = agentKnowledge.includes(source.file_path);
        return (
          <div
            key={source.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              border: `1px solid ${isActive ? colors.accent : colors.divider}`,
              background: isActive ? "rgba(103, 58, 183, 0.05)" : "#fff",
              borderRadius: 8,
              padding: `${spacing.xs}px 8px`,
              marginBottom: spacing.xs,
              cursor: isAgentSelected ? "pointer" : "default",
              opacity: isAgentSelected ? 1 : 0.6,
            }}
            onClick={() => handleToggle(source.file_path)}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: colors.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {source.name}
              </div>
              <div style={{ fontSize: 10, color: colors.textSecondary }}>
                {source.file_type.toUpperCase()} · {formatSize(source.size_bytes)}
              </div>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); handleDelete(source.id); }}
              style={{ background: "transparent", border: "none", color: colors.textMuted, cursor: "pointer", fontSize: 14, padding: 2 }}
              title="삭제"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
