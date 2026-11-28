import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Role, SessionUser } from '../../shared/types';
import { call } from './api';

interface AuthCtx {
  user: SessionUser | null; ready: boolean;
  login: (u: string, p: string) => Promise<void>; logout: () => Promise<void>;
  refresh: () => Promise<void>; hasRole: (...r: Role[]) => boolean;
}
const Ctx = createContext<AuthCtx>(null as never);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => { setUser(await call<SessionUser | null>('auth:me')); }, []);
  useEffect(() => { refresh().finally(() => setReady(true)); }, [refresh]);
  const login = async (username: string, password: string) => setUser(await call<SessionUser>('auth:login', { username, password }));
  const logout = async () => { await call('auth:logout'); setUser(null); };
  const hasRole = (...r: Role[]) => !!user && r.includes(user.role);
  return <Ctx.Provider value={{ user, ready, login, logout, refresh, hasRole }}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
