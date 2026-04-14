export const colors = {
  bg: "#fff",
  panel: "#fff",
  panelBg: "#fafafa",
  card: "#f5f5f5",
  accent: "hsla(263, 100%, 56%, 1)",
  accentHover: "hsla(263, 100%, 46%, 1)",
  text: "rgba(0,0,0,0.87)",
  textSecondary: "rgba(0,0,0,0.5)",
  textMuted: "rgba(0,0,0,0.3)",
  success: "hsla(132, 100%, 40%, 1)",
  error: "hsla(0, 100%, 44%, 1)",
  warning: "hsla(37, 100%, 57%, 1)",
  divider: "rgba(0,0,0,0.1)",
  chatBubbleUser: "#f0ecfc",
  chatBubbleAi: "#f8f8f8",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const fonts = {
  base: '"Noto Sans KR", -apple-system, BlinkMacSystemFont, system-ui, Roboto, "Helvetica Neue", "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
  mono: 'ui-monospace, "SF Mono", "Cascadia Code", monospace',
  size: "0.875rem",
  lineHeight: "1.42857",
  weight: 400,
} as const;
