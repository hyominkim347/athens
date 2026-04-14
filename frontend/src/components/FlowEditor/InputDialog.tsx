import { useState } from "react";
import { colors, spacing } from "../../styles/tokens";

interface InputDialogProps {
  variables: string[];
  onSubmit: (inputs: Record<string, string>) => void;
  onCancel: () => void;
}

export function InputDialog({ variables, onSubmit, onCancel }: InputDialogProps) {
  const [values, setValues] = useState<Record<string, string>>(
    Object.fromEntries(variables.map((v) => [v, ""]))
  );

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.4)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
    >
      <div style={{ background: "#fff", borderRadius: 12, padding: 24, minWidth: 360, maxWidth: 480 }}>
        <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 16, color: colors.text }}>
          실행 입력값
        </div>
        {variables.map((v) => (
          <div key={v} style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: colors.textSecondary, marginBottom: 4 }}>{v}</div>
            <input
              value={values[v]}
              onChange={(e) => setValues((prev) => ({ ...prev, [v]: e.target.value }))}
              placeholder={`{${v}} 값을 입력하세요`}
              style={{
                width: "100%",
                border: `1px solid ${colors.divider}`,
                borderRadius: 6,
                padding: "8px 12px",
                fontSize: 13,
              }}
            />
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
          <button
            onClick={onCancel}
            style={{ padding: "6px 16px", borderRadius: 6, border: `1px solid ${colors.divider}`, background: "transparent", fontSize: 12, cursor: "pointer" }}
          >
            취소
          </button>
          <button
            onClick={() => onSubmit(values)}
            style={{ padding: "6px 16px", borderRadius: 6, border: "none", background: colors.accent, color: "#fff", fontSize: 12, cursor: "pointer" }}
          >
            실행
          </button>
        </div>
      </div>
    </div>
  );
}
