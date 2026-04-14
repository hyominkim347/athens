import { useFlowStore } from "../../../stores/flowStore";
import { colors, spacing } from "../../../styles/tokens";

export function PropertiesPanel() {
  const { nodes, selectedNodeId, updateNodeData } = useFlowStore();
  const node = nodes.find((n) => n.id === selectedNodeId);

  if (!node) {
    return <div style={{ padding: 16, color: colors.textMuted, fontSize: 13 }}>노드를 선택하세요</div>;
  }

  const data = node.data;
  const isAgent = node.type === "agent";
  const onChange = (field: string, value: string) => updateNodeData(node.id, { [field]: value });

  return (
    <div style={{ padding: 12 }}>
      <div style={{ fontSize: 11, color: colors.textSecondary, textTransform: "uppercase", marginBottom: 12 }}>
        {isAgent ? "Agent 설정" : node.type === "router" ? "Router 설정" : "Task 설정"}
      </div>
      {isAgent ? (
        <>
          <Field label="역할 (Role)" value={data.role || ""} onChange={(v) => onChange("role", v)} />
          <Field label="목표 (Goal)" value={data.goal || ""} onChange={(v) => onChange("goal", v)} />
          <Field label="배경 (Backstory)" value={data.backstory || ""} onChange={(v) => onChange("backstory", v)} />
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>LLM 모델</div>
            <select
              value={data.llm || "gpt-4o"}
              onChange={(e) => onChange("llm", e.target.value)}
              style={{ width: "100%", border: `1px solid ${colors.divider}`, borderRadius: 6, padding: "6px 10px", fontSize: 12, background: "#fff" }}
            >
              <optgroup label="OpenAI">
                <option value="gpt-4o">GPT-4o</option>
                <option value="gpt-4o-mini">GPT-4o Mini</option>
                <option value="gpt-4.1">GPT-4.1</option>
                <option value="gpt-4.1-mini">GPT-4.1 Mini</option>
                <option value="gpt-4.1-nano">GPT-4.1 Nano</option>
                <option value="o3-mini">o3-mini</option>
              </optgroup>
              <optgroup label="Anthropic">
                <option value="anthropic/claude-sonnet-4-20250514">Claude Sonnet 4</option>
                <option value="anthropic/claude-haiku-4-5-20251001">Claude Haiku 4.5</option>
              </optgroup>
              <optgroup label="Google">
                <option value="gemini/gemini-2.0-flash">Gemini 2.0 Flash</option>
                <option value="gemini/gemini-2.5-pro-preview-05-06">Gemini 2.5 Pro</option>
              </optgroup>
            </select>
          </div>
          {(data.tools as string[] | undefined)?.length ? (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>할당된 도구</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                {(data.tools as string[]).map((t) => (
                  <span
                    key={t}
                    style={{
                      fontSize: 11,
                      background: "rgba(103, 58, 183, 0.08)",
                      color: colors.accent,
                      padding: "2px 8px",
                      borderRadius: 4,
                    }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          <details style={{ marginTop: 8 }}>
            <summary style={{ fontSize: 11, color: colors.textSecondary, cursor: "pointer", marginBottom: 8 }}>
              고급 설정
            </summary>
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>최대 반복 (Max Iterations)</div>
              <input
                type="number"
                value={data.max_iter ?? 25}
                onChange={(e) => updateNodeData(node.id, { max_iter: parseInt(e.target.value) || 25 })}
                style={{ width: "100%", border: `1px solid ${colors.divider}`, borderRadius: 6, padding: "6px 10px", fontSize: 12 }}
              />
            </div>
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>분당 최대 요청 (Max RPM)</div>
              <input
                type="number"
                value={data.max_rpm ?? ""}
                onChange={(e) => updateNodeData(node.id, { max_rpm: e.target.value ? parseInt(e.target.value) : undefined })}
                placeholder="제한 없음"
                style={{ width: "100%", border: `1px solid ${colors.divider}`, borderRadius: 6, padding: "6px 10px", fontSize: 12 }}
              />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, fontSize: 12, color: colors.text }}>
              <input
                type="checkbox"
                checked={!!data.allow_delegation}
                onChange={(e) => updateNodeData(node.id, { allow_delegation: e.target.checked })}
              />
              위임 허용 (Allow Delegation)
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, fontSize: 12, color: colors.text }}>
              <input
                type="checkbox"
                checked={!!data.verbose}
                onChange={(e) => updateNodeData(node.id, { verbose: e.target.checked })}
              />
              상세 로그 (Verbose)
            </label>
          </details>
        </>
      ) : node.type === "router" ? (
        <>
          <Field label="라벨" value={data.label || ""} onChange={(v) => onChange("label", v)} />
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>분기 유형</div>
            <select
              value={(data.router_type as string) || "rule"}
              onChange={(e) => onChange("router_type", e.target.value)}
              style={{ width: "100%", border: `1px solid ${colors.divider}`, borderRadius: 6, padding: "6px 10px", fontSize: 12, background: "#fff" }}
            >
              <option value="rule">규칙 기반</option>
              <option value="llm">LLM 판단</option>
            </select>
          </div>
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>
              {(data.router_type as string) === "llm" ? "LLM 판단 기준 (프롬프트)" : "조건식 (Python)"}
            </div>
            <textarea
              value={(data.condition as string) || ""}
              onChange={(e) => updateNodeData(node.id, { condition: e.target.value })}
              placeholder={(data.router_type as string) === "llm" ? "이전 결과가 충분히 좋은지 판단하라" : '"approved" in result'}
              rows={3}
              style={{ width: "100%", border: `1px solid ${colors.divider}`, borderRadius: 6, padding: "6px 10px", fontSize: 12, resize: "vertical" }}
            />
          </div>
        </>
      ) : (
        <>
          <Field label="설명 (Description)" value={data.description || ""} onChange={(v) => onChange("description", v)} />
          <Field label="기대 출력" value={data.expected_output || ""} onChange={(v) => onChange("expected_output", v)} />
          {(() => {
            const taskNodes = nodes.filter((n) => n.type === "task" && n.id !== node.id);
            if (taskNodes.length === 0) return null;
            const currentContext = (data.context as string[]) || [];
            return (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>컨텍스트 (다른 Task 참조)</div>
                {taskNodes.map((tn) => (
                  <label key={tn.id} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4, fontSize: 12, color: colors.text }}>
                    <input
                      type="checkbox"
                      checked={currentContext.includes(tn.id)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...currentContext, tn.id]
                          : currentContext.filter((id) => id !== tn.id);
                        updateNodeData(node.id, { context: next });
                      }}
                    />
                    {(tn.data.label as string) || (tn.data.description as string)?.slice(0, 30) || tn.id}
                  </label>
                ))}
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, color: colors.textSecondary, marginBottom: 4 }}>{label}</div>
      <input value={value} onChange={(e) => onChange(e.target.value)} style={{ width: "100%", border: `1px solid ${colors.divider}`, borderRadius: 6, padding: "6px 10px", fontSize: 12 }} />
    </div>
  );
}
