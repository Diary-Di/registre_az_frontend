import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api, restoreSession, setToken } from "./api";
import type { User } from "./types";

interface Ctx {
  user: User | null;
  ready: boolean;
  login(id: string, pwd: string): Promise<string | null>;
  completeMfa(challenge: string, code: string): Promise<void>;
  logout(): Promise<void>;
  hasRole(...r: string[]): boolean;
}
const AuthCtx = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const logout = async () => {
    try {
      await api("/auth/logout/", { method: "POST" });
    } finally {
      setToken(null);
      setUser(null);
    }
  };
  useEffect(() => {
    restoreSession()
      .then((restored) => restored ? api<User>("/auth/me/").then(setUser) : setUser(null))
      .catch(() => setUser(null))
      .finally(() => setReady(true));
    const handleLogout = () => { setToken(null); setUser(null); };
    window.addEventListener("az:logout", handleLogout);
    return () => window.removeEventListener("az:logout", handleLogout);
  }, []);
  const login = async (identifiant: string, password: string) => {
    const r = await api<{ access?: string; mfa_required?: boolean; challenge?: string }>(
      "/auth/login/", { method: "POST", json: { identifiant, password } });
    if (r.mfa_required && r.challenge) return r.challenge;
    if (!r.access) throw new Error("Réponse de connexion invalide.");
    setToken(r.access);
    try {
      setUser(await api<User>("/auth/me/"));
    } catch (error) {
      setToken(null);
      throw error;
    }
    return null;
  };
  const completeMfa = async (challenge: string, code: string) => {
    const r = await api<{ access: string }>("/auth/mfa/verify/", {
      method: "POST", json: { challenge, code },
    });
    setToken(r.access);
    try {
      setUser(await api<User>("/auth/me/"));
    } catch (error) {
      setToken(null);
      throw error;
    }
  };
  const hasRole = (...r: string[]) => !!user?.roles.some((x) => r.includes(x));
  return <AuthCtx.Provider value={{ user, ready, login, completeMfa, logout, hasRole }}>{children}</AuthCtx.Provider>;
}
