const API_BASE = import.meta.env.VITE_API_URL || '/api';
const CSRF_COOKIE_NAME = 'csrf_token';
const CSRF_HEADER_NAME = 'X-CSRF-Token';
const PENDING_SUPER_ADMIN_ACTION_KEY = '__pending_super_admin_action';

function getDeviceId() {
  const KEY = '__device_id';
  const LEGACY_KEY = '__device_fp';
  let deviceId = localStorage.getItem(KEY);
  if (deviceId) return deviceId;

  const legacyDeviceId = localStorage.getItem(LEGACY_KEY);
  if (legacyDeviceId) {
    localStorage.setItem(KEY, legacyDeviceId);
    return legacyDeviceId;
  }

  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    deviceId = crypto.randomUUID();
  } else {
    deviceId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }

  localStorage.setItem(KEY, deviceId);
  return deviceId;
}

function getCookie(name) {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const pairs = document.cookie ? document.cookie.split('; ') : [];
  for (const pair of pairs) {
    if (pair.startsWith(prefix)) return decodeURIComponent(pair.slice(prefix.length));
  }
  return null;
}

function serializeBody(body) {
  if (!body) return null;
  if (body instanceof FormData) {
    const entries = [];
    for (const [key, value] of body.entries()) {
      if (value instanceof File || value instanceof Blob) continue;
      entries.push([key, String(value)]);
    }
    return { type: 'form_data', entries };
  }
  return { type: 'json', value: body };
}

function deserializeBody(serialized) {
  if (!serialized) return undefined;
  if (serialized.type === 'form_data') {
    const formData = new FormData();
    for (const [key, value] of serialized.entries || []) {
      formData.append(key, value);
    }
    return formData;
  }
  return serialized.value;
}

function savePendingSuperAdminAction(method, path, body) {
  if (typeof window === 'undefined') return;
  const payload = {
    method,
    path,
    body: serializeBody(body),
    next: `${window.location.pathname}${window.location.search}`,
  };
  sessionStorage.setItem(PENDING_SUPER_ADMIN_ACTION_KEY, JSON.stringify(payload));
}

function readPendingSuperAdminAction() {
  if (typeof window === 'undefined') return null;
  const raw = sessionStorage.getItem(PENDING_SUPER_ADMIN_ACTION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    sessionStorage.removeItem(PENDING_SUPER_ADMIN_ACTION_KEY);
    return null;
  }
}

function clearPendingSuperAdminAction() {
  if (typeof window === 'undefined') return;
  sessionStorage.removeItem(PENDING_SUPER_ADMIN_ACTION_KEY);
}

async function request(method, path, body) {
  const headers = { 'Accept': 'application/json', 'X-Device-Id': getDeviceId() };
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const csrf = getCookie(CSRF_COOKIE_NAME);
    if (csrf) headers[CSRF_HEADER_NAME] = csrf;
  }
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const detail = err.detail ?? {};
    const errors = err.errors || detail.errors || {};
    const message = err.message || detail.message || (typeof detail === 'string' ? detail : res.statusText);
    const isSuperAdminWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
      && path.startsWith('/super-admin');
    if (res.status === 403 && isSuperAdminWrite && message === 'Password confirmation required' && typeof window !== 'undefined') {
      const next = `${window.location.pathname}${window.location.search}`;
      savePendingSuperAdminAction(method, path, body);
      if (!window.location.pathname.startsWith('/confirm-password')) {
        window.location.assign(`/confirm-password?next=${encodeURIComponent(next)}`);
      }
    }
    if (res.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('auth:unauthorized', { detail: { path, message } }));
    }
    throw { status: res.status, errors, message };
  }

  if (res.status === 204) return null;
  return res.json();
}

async function replayPendingSuperAdminAction() {
  const pending = readPendingSuperAdminAction();
  if (!pending) return { replayed: false };

  clearPendingSuperAdminAction();
  try {
    const data = await request(pending.method, pending.path, deserializeBody(pending.body));
    return { replayed: true, ok: true, data };
  } catch (error) {
    return { replayed: true, ok: false, error };
  }
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path, body) => request('DELETE', path, body),
  replayPendingSuperAdminAction,
  clearPendingSuperAdminAction,
};

export default api;
