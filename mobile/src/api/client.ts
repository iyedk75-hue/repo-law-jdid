import axios, { AxiosError, AxiosInstance } from "axios";
import { API_URL } from "@/config";
import { getDeviceId, getTokens } from "@/auth/storage";

/** Normalized API error the UI can consume. */
export type ApiError = {
  status: number;
  message: string;
  /** field -> [messages], mirrors the backend's {"errors": {...}} shape. */
  errors?: Record<string, string[]>;
};

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  timeout: 20000,
});

// Attach auth headers on every request.
api.interceptors.request.use(async (config) => {
  const tokens = await getTokens();
  const deviceId = await getDeviceId();
  config.headers = config.headers ?? {};
  config.headers["X-Device-Id"] = deviceId;
  if (tokens) {
    config.headers["Authorization"] = `Bearer ${tokens.accessToken}`;
    config.headers["X-Session-Verifier"] = tokens.sessionVerifier;
  }
  return config;
});

// Normalize errors and react to auth failures.
api.interceptors.response.use(
  (res) => res,
  (error: AxiosError<any>) => {
    const status = error.response?.status ?? 0;
    const data = error.response?.data as any;

    if (status === 401 && onUnauthorized) {
      // Token rejected / session rotated to another device → force logout.
      onUnauthorized();
    }

    let message = "Network error";
    let errors: Record<string, string[]> | undefined;
    if (data) {
      if (typeof data.detail === "string") message = data.detail;
      else if (data.detail && typeof data.detail === "object" && data.detail.errors) {
        errors = data.detail.errors;
        message = firstError(errors) ?? "Validation error";
      } else if (data.errors) {
        errors = data.errors;
        message = firstError(errors) ?? "Validation error";
      }
    }
    const apiError: ApiError = { status, message, errors };
    return Promise.reject(apiError);
  }
);

function firstError(errors?: Record<string, string[]>): string | undefined {
  if (!errors) return undefined;
  const first = Object.values(errors)[0];
  return Array.isArray(first) ? first[0] : undefined;
}

/** Convenience typed helpers. */
export async function get<T>(url: string, params?: Record<string, any>): Promise<T> {
  const res = await api.get<T>(url, { params });
  return res.data;
}
export async function post<T>(url: string, body?: any): Promise<T> {
  const res = await api.post<T>(url, body);
  return res.data;
}
export async function patch<T>(url: string, body?: any): Promise<T> {
  const res = await api.patch<T>(url, body);
  return res.data;
}
export async function put<T>(url: string, body?: any): Promise<T> {
  const res = await api.put<T>(url, body);
  return res.data;
}
export async function del<T>(url: string): Promise<T> {
  const res = await api.delete<T>(url);
  return res.data;
}

/** POST multipart/form-data (file uploads: avatar, candidate photo). */
export async function postForm<T>(url: string, form: FormData, method: "post" | "patch" = "post"): Promise<T> {
  const res = await api.request<T>({
    url,
    method,
    data: form,
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}
