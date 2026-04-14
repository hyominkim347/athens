import { colors, fonts, spacing } from "../../styles/tokens";
import type { ChatMessage as ChatMessageType } from "../../types/flow";

export function ChatMessage({ message }: { message: ChatMessageType }) {
  const isUser = message.role === "user";

  return (
    <div style={{ marginBottom: spacing.sm }}>
      <div
        style={{
          background: isUser ? colors.chatBubbleUser : colors.chatBubbleAi,
          color: colors.text,
          padding: `${spacing.sm}px ${spacing.md}px`,
          borderRadius: 8,
          fontSize: 13,
          fontFamily: fonts.base,
          lineHeight: 1.5,
          whiteSpace: "pre-wrap",
        }}
      >
        {message.content}
      </div>
      {message.actions && message.actions.length > 0 && (
        <div
          style={{
            marginTop: spacing.xs,
            padding: `${spacing.xs}px ${spacing.sm}px`,
            background: "rgba(103, 58, 183, 0.08)",
            borderRadius: 6,
            fontSize: 11,
            color: colors.accent,
          }}
        >
          ✨ {message.actions.length}개 노드 작업 완료
        </div>
      )}
    </div>
  );
}
