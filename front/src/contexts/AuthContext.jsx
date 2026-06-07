import { createContext, useContext, useState, useEffect } from 'react';
import api from '@/lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const bootstrapFromCookieSession = async () => {
      // We can't read which role cookie is set (HTTP-only), so probe all three
      // in parallel and take the first that resolves. One round-trip instead of
      // up to three sequential 401s — this is what the initial Loader waits on.
      const endpoints = ['/super-admin/user', '/admin/user', '/user'];
      try {
        const data = await Promise.any(endpoints.map((e) => api.get(e)));
        if (!cancelled) setUser(data);
      } catch {
        // All rejected → guest. Fall through to mark auth as ready.
      }
      if (!cancelled) setAuthReady(true);
    };

    bootstrapFromCookieSession();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!authReady || !user?.role) return;
    let endpoint = '/user';
    if (user.role === 'admin') endpoint = '/admin/user';
    if (user.role === 'super_admin') endpoint = '/super-admin/user';
    let cancelled = false;

    const verifySession = async () => {
      try {
        const data = await api.get(endpoint);
        if (!cancelled) setUser(data);
      } catch (err) {
        if (!cancelled && err.status === 401) {
          setUser(null);
        }
      }
    };

    verifySession();
    const interval = window.setInterval(verifySession, 15000);
    window.addEventListener('focus', verifySession);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('focus', verifySession);
    };
  }, [authReady, user?.role]);

  useEffect(() => {
    const onUnauthorized = () => {
      setUser((prev) => (prev ? null : prev));
    };
    window.addEventListener('auth:unauthorized', onUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', onUnauthorized);
  }, []);

  const login = (userData) => {
    sessionStorage.removeItem('exam_notification_shown');
    sessionStorage.removeItem('driving_notification_shown');
    setUser(userData);
    setAuthReady(true);
  };
  const logout = async () => {
    try { await api.post('/logout'); } catch { /* ignore */ }
    sessionStorage.removeItem('exam_notification_shown');
    sessionStorage.removeItem('driving_notification_shown');
    setUser(null);
    setAuthReady(true);
  };

  const updateUser = (partial) => setUser((prev) => prev ? { ...prev, ...partial } : prev);

  const isAuthenticated = !!user;
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const isSchoolAdmin = user?.role === 'admin';
  const isSuperAdmin = user?.role === 'super_admin';
  const isCandidate = user?.role === 'candidate';
  const adminBasePath = isSuperAdmin ? '/super-admin' : '/admin';
  const apiBasePath = isSuperAdmin ? '/super-admin' : '/admin';

  return (
    <AuthContext.Provider value={{ user, authReady, login, logout, updateUser, isAuthenticated, isAdmin, isSchoolAdmin, isSuperAdmin, isCandidate, adminBasePath, apiBasePath }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}

