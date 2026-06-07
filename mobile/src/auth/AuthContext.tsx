import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { authApi } from "@/api/endpoints";
import { setUnauthorizedHandler } from "@/api/client";
import { clearTokens, getTokens, saveTokens } from "./storage";
import type { LoginResponse, User } from "@/api/types";

interface AuthState {
  user: User | null;
  authReady: boolean;
  isAuthenticated: boolean;
  isCandidate: boolean;
  isSchoolAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  adminLogin: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string, confirm: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: User) => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const loggingOut = useRef(false);

  const doLogout = useCallback(async () => {
    if (loggingOut.current) return;
    loggingOut.current = true;
    try {
      await authApi.logout().catch(() => undefined);
    } finally {
      await clearTokens();
      setUserState(null);
      loggingOut.current = false;
    }
  }, []);

  // Force-logout when the API reports 401 (token rejected / session moved device).
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearTokens().then(() => setUserState(null));
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Bootstrap: if we have stored tokens, fetch the current user.
  useEffect(() => {
    (async () => {
      try {
        const tokens = await getTokens();
        if (tokens) {
          const { user } = await authApi.me();
          setUserState(user);
        }
      } catch {
        await clearTokens();
        setUserState(null);
      } finally {
        setAuthReady(true);
      }
    })();
  }, []);

  const applyLogin = useCallback(async (res: LoginResponse) => {
    await saveTokens({ accessToken: res.access_token, sessionVerifier: res.session_verifier });
    setUserState(res.user);
    return res.user;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => applyLogin(await authApi.login(email, password)),
    [applyLogin]
  );
  const adminLogin = useCallback(
    async (email: string, password: string) => applyLogin(await authApi.adminLogin(email, password)),
    [applyLogin]
  );
  const register = useCallback(async (name: string, email: string, password: string, confirm: string) => {
    await authApi.register({ name, email, password, password_confirmation: confirm });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      authReady,
      isAuthenticated: !!user,
      isCandidate: user?.role === "candidate",
      isSchoolAdmin: user?.role === "admin",
      login,
      adminLogin,
      register,
      logout: doLogout,
      setUser: setUserState,
    }),
    [user, authReady, login, adminLogin, register, doLogout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
