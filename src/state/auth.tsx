/**
 * Mock Google SSO gate. The real app exchanges a Google ID token server-side
 * and checks the invite allowlist; here we model the same shape locally.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { TeamMember } from '../types';
import { TEAM } from '../api/db';

const STORAGE_KEY = 'ao.mll.session.v1';

interface AuthState {
  user: TeamMember | null;
  signIn: () => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

function loadSession(): TeamMember | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as TeamMember) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<TeamMember | null>(loadSession);

  const signIn = useCallback(() => {
    // Allowlisted invite — the first team member is "you".
    const me = TEAM[0];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(me));
    setUser(me);
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, signIn, signOut }), [user, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
