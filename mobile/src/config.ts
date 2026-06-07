import Constants from "expo-constants";

/**
 * API base URL, e.g. http://192.168.1.10:8000/api
 *
 * Override per environment in app.json -> expo.extra.apiUrl, or at runtime with
 * the EXPO_PUBLIC_API_URL env var (takes precedence). Use your dev machine's LAN
 * IP (not localhost) so a physical phone can reach the backend.
 */
const fromExtra =
  (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;

export const API_URL: string =
  process.env.EXPO_PUBLIC_API_URL || fromExtra || "http://127.0.0.1:8000/api";

/** Host root without the trailing /api — used to resolve /uploads/... media URLs. */
export const MEDIA_BASE: string = API_URL.replace(/\/api\/?$/, "");

/** Turn a possibly-relative path (e.g. "/uploads/x.mp3") into an absolute URL. */
export function mediaUrl(path?: string | null): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  return `${MEDIA_BASE}${path.startsWith("/") ? "" : "/"}${path}`;
}
