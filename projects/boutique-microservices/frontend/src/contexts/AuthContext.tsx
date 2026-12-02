import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { RegisterCredentials, User } from '../types';
import { authService } from '../services/authService';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  /** True only while the saved session is being checked on first load. */
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (details: RegisterCredentials) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const saveTokens = (token: string, refreshToken: string) => {
  localStorage.setItem('accessToken', token);
  localStorage.setItem('refreshToken', refreshToken);
};

const clearTokens = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
};

/** Best readable message from an API error. */
export const authErrorMessage = (err: any, fallback: string): string =>
  err?.response?.data?.message || err?.response?.data?.error || fallback;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore a saved session. No token means signed out, never "signed in as nobody".
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!localStorage.getItem('accessToken')) {
        setLoading(false);
        return;
      }
      try {
        const me = await authService.getCurrentUser();
        if (!cancelled) setUser(me);
      } catch {
        clearTokens();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Another tab signed out (tokens removed): follow it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'accessToken' && !e.newValue) setUser(null);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authService.login({ email, password });
    saveTokens(res.token, res.refreshToken);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (details: RegisterCredentials) => {
    const res = await authService.register(details);
    saveTokens(res.token, res.refreshToken);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    // Clear locally first so a failed network call can't leave the session behind.
    clearTokens();
    setUser(null);
    try {
      await authService.logout();
    } catch {
      /* stateless tokens: nothing else to undo */
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
