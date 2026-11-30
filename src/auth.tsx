import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api, setToken } from "./api";
import type { User } from "./types";

interface Ctx { user: User | null; ready: boolean; login(id: string, pwd: string): Promise<void>; logout(): void; hasRole(...r: string[]): boolean }
const AuthCtx = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const logout = () => { setToken(null); setUser(null); };
  useEffect(() => {
    if (!sessionStorage.getItem("az_token") && !sessionStorage.getItem("az_refresh")) {
      setReady(true);
    } else {
      api<User>("/auth/me/").then(setUser).catch(() => setUser(null)).finally(() => setReady(true));
    }
    window.addEventListener("az:logout", logout);
    return () => window.removeEventListener("az:logout", logout);
  }, []);
  const login = async (identifiant: string, password: string) => {
    const r = await api<{ access: string; refresh: string }>("/auth/login/", { method: "POST", json: { identifiant, password } });
    setToken(r.access, r.refresh);
    try {
      setUser(await api<User>("/auth/me/"));
    } catch (error) {
      setToken(null);
      throw error;
    }
  };
  const hasRole = (...r: string[]) => !!user?.roles.some((x) => r.includes(x));
  return <AuthCtx.Provider value={{ user, ready, login, logout, hasRole }}>{children}</AuthCtx.Provider>;
}
