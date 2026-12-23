"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api/client";
import type { User } from "@/lib/api/types";
import { clearStoredToken, getStoredToken, setStoredToken } from "@/lib/auth/storage";

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<User | null>;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const restoreSession = async () => {
      const stored = getStoredToken();
      if (!stored) {
        await Promise.resolve();
        if (active) {
          setReady(true);
        }
        return;
      }
      try {
        const profile = await api.me(stored, controller.signal);
        if (active) {
          setToken(stored);
          setUser(profile);
        }
      } catch (error: unknown) {
        if (!(error instanceof Error && error.name === "AbortError")) {
          clearStoredToken();
        }
      } finally {
        if (active && !controller.signal.aborted) {
          setReady(true);
        }
      }
    };

    void restoreSession();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const tokenResponse = await api.login(email.trim(), password);
    const profile = await api.me(tokenResponse.access_token);
    setStoredToken(tokenResponse.access_token);
    setToken(tokenResponse.access_token);
    setUser(profile);
    return profile;
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      await api.register({ name: name.trim(), email: email.trim(), password });
      return login(email, password);
    },
    [login],
  );

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    if (!token) {
      return null;
    }
    const profile = await api.me(token);
    setUser(profile);
    return profile;
  }, [token]);

  const updateUser = useCallback((nextUser: User) => {
    setUser(nextUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, token, ready, login, register, logout, refreshUser, updateUser }),
    [user, token, ready, login, register, logout, refreshUser, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth должен использоваться внутри AuthProvider");
  }
  return context;
}
