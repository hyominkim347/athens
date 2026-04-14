import { useEffect, useState } from "react";
import { executionsApi } from "../../api/client";
import { colors, spacing, fonts } from "../../styles/tokens";
import type { Execution } from "../../types/flow";

interface ExecutionHistoryProps {
  crewId: string;
  onSelect: (execution: Execution) => void;
}

export function ExecutionHistory({ crewId, onSelect }: ExecutionHistoryProps) {
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    executionsApi.list(crewId).then(setExecutions).catch(() => {}).finally(() => setLoading(false));
  }, [crewId]);

  const statusColor = (s: string) =>
    s === "completed" ? colors.success : s === "failed" ? colors.error : colors.warning;

  const formatDuration = (exec: Execution) => {
    if (!exec.started_at || !exec.finished_at) return "—";
    const ms = new Date(exec.finished_at).getTime() - new Date(exec.started_at).getTime();
    return ms < 60000 ? `${(ms / 1000).toFixed(1)}s` : `${(ms / 60000).toFixed(1)}m`;
  };

  if (loading) return <div style={{ padding: spacing.lg, color: colors.textMuted, fontSize: 13 }}>로딩 중...</div>;

  if (executions.length === 0) {
    return <div style={{ padding: spacing.lg, color: colors.textMuted, fontSize: 13 }}>실행 이력이 없습니다</div>;
  }

  return (
    <div style={{ padding: spacing.lg }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: spacing.md, color: colors.text }}>실행 이력</div>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
        <thead>
          <tr style={{ borderBottom: `1px solid ${colors.divider}` }}>
            <th style={{ textAlign: "left", padding: "6px 8px", color: colors.textSecondary, fontWeight: 500 }}>상태</th>
            <th style={{ textAlign: "left", padding: "6px 8px", color: colors.textSecondary, fontWeight: 500 }}>시작 시간</th>
            <th style={{ textAlign: "left", padding: "6px 8px", color: colors.textSecondary, fontWeight: 500 }}>소요 시간</th>
            <th style={{ textAlign: "right", padding: "6px 8px", color: colors.textSecondary, fontWeight: 500 }}>토큰</th>
          </tr>
        </thead>
        <tbody>
          {executions.map((exec) => (
            <tr
              key={exec.id}
              onClick={() => onSelect(exec)}
              style={{ borderBottom: `1px solid ${colors.divider}`, cursor: "pointer" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = colors.card)}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              <td style={{ padding: "8px" }}>
                <span style={{
                  display: "inline-block",
                  padding: "1px 6px",
                  borderRadius: 4,
                  fontSize: 11,
                  background: `${statusColor(exec.status)}22`,
                  color: statusColor(exec.status),
                }}>
                  {exec.status}
                </span>
              </td>
              <td style={{ padding: "8px", color: colors.text }}>
                {new Date(exec.started_at).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
              </td>
              <td style={{ padding: "8px", color: colors.textSecondary }}>{formatDuration(exec)}</td>
              <td style={{ padding: "8px", textAlign: "right", fontFamily: fonts.mono, color: colors.textSecondary }}>
                {exec.token_usage ? exec.token_usage.toLocaleString() : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
