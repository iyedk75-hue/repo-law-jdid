/** Format an ISO date string for display. Falls back to the raw value. */
export function formatDate(iso?: string | null, locale = "fr"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(locale === "ar" ? "ar-TN" : "fr-FR", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(iso?: string | null, locale = "fr"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString(locale === "ar" ? "ar-TN" : "fr-FR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Pick the best localized title/description for a course given the active locale. */
export function localized(
  obj: { title?: string | null; title_ar?: string | null; title_fr?: string | null } | any,
  base: "title" | "description",
  locale: string
): string {
  if (locale === "ar") return obj[`${base}_ar`] || obj[`${base}_fr`] || obj[base] || "";
  return obj[`${base}_fr`] || obj[base] || obj[`${base}_ar`] || "";
}

export function mmss(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
