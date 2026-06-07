/** Design tokens mirrored from the web app (front/src/index.css Material 3 theme). */
export const colors = {
  primary: "#00175c",
  primaryDark: "#001033",
  secondary: "#9d4300",
  secondarySoft: "#c75a16",
  tertiary: "#001e49",
  error: "#ba1a1a",
  success: "#1f7a4d",
  warning: "#9a6700",
  bg: "#f7f9fb",
  surface: "#ffffff",
  surfaceAlt: "#eef2f7",
  border: "#dbe2ea",
  text: "#1a1c1e",
  textMuted: "#5a6470",
  textInverse: "#ffffff",
  // status pills
  scheduled: "#1d4ed8",
  passed: "#059669",
  failed: "#dc2626",
  cancelled: "#64748b",
} as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

export const spacing = (n: number) => n * 4;

export const fonts = {
  regular: "Tajawal_400Regular",
  medium: "Tajawal_500Medium",
  bold: "Tajawal_700Bold",
} as const;

/** Status -> color helper for exams / accounts. */
export function statusColor(status?: string | null): string {
  switch (status) {
    case "passed":
    case "active":
      return colors.passed;
    case "failed":
    case "inactive":
      return colors.failed;
    case "cancelled":
      return colors.cancelled;
    default:
      return colors.scheduled;
  }
}
