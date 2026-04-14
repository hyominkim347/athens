import { useEffect, useState, useCallback } from "react";
import { colors, spacing, fonts } from "../../styles/tokens";

interface LogEntry {
  agent: string;
  log: string;
  timestamp: string;
}

export function ExecutionView({ executionId, onBack }: { executionId: string; onBack?: () => void }) {
  const [status, setStatus] = useState<string>("running");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [outputs, setOutputs] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<Record<string, number> | null>(null);
  const [feedbackRating, setFeedbackRating] = useState<number | null>(null);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);

  const handleWsMessage = useCallback((msg: Record<string, unknown>) => {
    if (msg.type === "exec_status") {
      setStatus(msg.status as string);
    } else if (msg.type === "exec_log") {
      setLogs((prev) => [
        ...prev,
        { agent: msg.agent as string, log: msg.log as string, timestamp: new Date().toISOString() },
      ]);
    } else if (msg.type === "exec_complete") {
      setStatus("completed");
      setOutputs(msg.outputs as Record<string, unknown>);
      setUsage((msg.usage as Record<string, number>) || null);
    } else if (msg.type === "error") {
      setStatus("failed");
      setError(msg.message as string);
    }
  }, []);

  useEffect(() => {
    (window as any).__execViewOnMessage = handleWsMessage;
    return () => {
      delete (window as any).__execViewOnMessage;
    };
  }, [handleWsMessage]);

  const statusColor =
    status === "completed" ? colors.success : status === "failed" ? colors.error : colors.warning;

  return (
    <div style={{ padding: spacing.lg, overflowY: "auto", height: "100%", background: colors.bg, color: colors.text }}>
      {onBack && (
        <button
          onClick={onBack}
          style={{
            background: "transparent",
            border: "none",
            color: colors.accent,
            cursor: "pointer",
            fontSize: 12,
            padding: 0,
            marginBottom: spacing.sm,
          }}
        >
          ← 실행 이력
        </button>
      )}
      <h3 style={{ margin: `0 0 ${spacing.md}px`, fontSize: 15, color: colors.text }}>실행 결과</h3>
      <div style={{ marginBottom: spacing.md }}>
        <span
          style={{
            display: "inline-block",
            padding: `2px ${spacing.sm}px`,
            borderRadius: 4,
            fontSize: 12,
            fontWeight: 500,
            background: `${statusColor}22`,
            color: statusColor,
          }}
        >
          {status}
        </span>
      </div>

      {logs.length > 0 && (
        <div style={{ marginBottom: spacing.md }}>
          <div style={{ fontSize: 12, color: colors.textMuted, marginBottom: spacing.xs }}>실행 로그</div>
          {logs.map((log, i) => (
            <div
              key={i}
              style={{
                background: colors.card,
                borderRadius: 6,
                padding: spacing.sm,
                marginBottom: spacing.xs,
                fontSize: 12,
                fontFamily: fonts.mono,
              }}
            >
              <span style={{ color: colors.accent, marginRight: spacing.sm }}>[{log.agent}]</span>
              <span style={{ color: colors.text }}>{log.log}</span>
            </div>
          ))}
        </div>
      )}

      {outputs && (
        <div style={{ marginBottom: spacing.md }}>
          <div style={{ fontSize: 12, color: colors.textMuted, marginBottom: spacing.xs }}>출력</div>
          <pre
            style={{
              background: colors.card,
              borderRadius: 8,
              padding: spacing.md,
              fontSize: 12,
              fontFamily: fonts.mono,
              whiteSpace: "pre-wrap",
              maxHeight: 300,
              overflow: "auto",
              color: colors.text,
            }}
          >
            {JSON.stringify(outputs, null, 2)}
          </pre>
        </div>
      )}

      {usage && (
        <div style={{ marginBottom: spacing.md }}>
          <div style={{ fontSize: 12, color: colors.textMuted, marginBottom: spacing.xs }}>토큰 사용량</div>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            {[
              { label: "총 토큰", key: "total_tokens" },
              { label: "입력", key: "prompt_tokens" },
              { label: "출력", key: "completion_tokens" },
              { label: "요청 수", key: "successful_requests" },
            ].map(({ label, key }) => (
              <div key={key} style={{ background: colors.card, borderRadius: 8, padding: "8px 14px" }}>
                <div style={{ fontSize: 10, color: colors.textSecondary }}>{label}</div>
                <div style={{ fontSize: 16, fontWeight: 600, fontFamily: fonts.mono, color: colors.text }}>
                  {(usage[key] || 0).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {status === "completed" && !feedbackSent && (
        <div style={{ marginBottom: spacing.md, background: colors.card, borderRadius: 8, padding: spacing.md }}>
          <div style={{ fontSize: 12, color: colors.textMuted, marginBottom: spacing.sm }}>실행 결과 평가</div>
          <div style={{ display: "flex", gap: 4, marginBottom: spacing.sm }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                onClick={() => setFeedbackRating(n)}
                style={{
                  width: 32, height: 32, borderRadius: 6,
                  border: feedbackRating === n ? `2px solid ${colors.accent}` : `1px solid ${colors.divider}`,
                  background: feedbackRating === n ? colors.accent + "15" : "#fff",
                  cursor: "pointer", fontSize: 14,
                }}
              >
                {n}
              </button>
            ))}
          </div>
          <textarea
            value={feedbackComment}
            onChange={(e) => setFeedbackComment(e.target.value)}
            placeholder="코멘트 (선택)"
            rows={2}
            style={{ width: "100%", border: `1px solid ${colors.divider}`, borderRadius: 6, padding: "6px 10px", fontSize: 12, marginBottom: spacing.sm, resize: "vertical" }}
          />
          <button
            disabled={!feedbackRating}
            onClick={async () => {
              await fetch("/api/knowledge/feedback", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ execution_id: executionId, rating: feedbackRating, comment: feedbackComment }),
              });
              setFeedbackSent(true);
            }}
            style={{
              padding: "6px 16px", borderRadius: 6, border: "none",
              background: feedbackRating ? colors.accent : colors.divider,
              color: "#fff", fontSize: 12, cursor: feedbackRating ? "pointer" : "default",
            }}
          >
            피드백 제출
          </button>
        </div>
      )}
      {feedbackSent && (
        <div style={{ marginBottom: spacing.md, fontSize: 12, color: colors.success }}>
          피드백이 제출되었습니다
        </div>
      )}

      {error && (
        <div>
          <div style={{ fontSize: 12, color: colors.error, marginBottom: spacing.xs }}>에러</div>
          <pre
            style={{
              background: `${colors.error}11`,
              border: `1px solid ${colors.error}33`,
              borderRadius: 8,
              padding: spacing.md,
              fontSize: 12,
              fontFamily: fonts.mono,
              whiteSpace: "pre-wrap",
              color: colors.error,
            }}
          >
            {error}
          </pre>
        </div>
      )}

      {status === "running" && logs.length === 0 && (
        <div style={{ color: colors.textMuted, fontSize: 13 }}>실행 대기 중...</div>
      )}
    </div>
  );
}
