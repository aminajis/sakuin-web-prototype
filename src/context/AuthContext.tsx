import React, { createContext, useCallback, useContext, useState } from 'react';
import { authService } from '@/services/auth.service';
import { AlertMessage, AuthUser, LoginCredentials, Santri } from '@/types';
import { clearAllCache } from '@/utils/cache';

interface AuthContextValue {
  currentUser: AuthUser | null;
  waliChildren: Santri[];
  alert: AlertMessage | null;
  isLoggingIn: boolean;
  login: (credentials: LoginCredentials) => Promise<AuthUser>;
  logout: () => void;
  showAlert: (message: string, type?: 'success' | 'error') => void;
  clearAlert: () => void;
  getHomeRouteForRole: (role?: AuthUser['role']) => string;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function getHomeRouteForRole(role?: AuthUser['role']): string {
  switch (role) {
    case 'super_admin':
      return '/superadmin';
    case 'admin':
    case 'admin_pesantren':
      return '/admin';
    case 'kasir':
    case 'kasir_warung':
      return '/kasir';
    case 'wali_santri':
      return '/wali';
    default:
      return '/login';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [waliChildren, setWaliChildren] = useState<Santri[]>([]);
  const [alert, setAlert] = useState<AlertMessage | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const showAlert = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      const id = Date.now();
      setAlert({ id, message, type });
      setTimeout(() => {
        setAlert((prev) => (prev?.id === id ? null : prev));
      }, 4000);
    },
    []
  );

  const clearAlert = useCallback(() => {
    setAlert(null);
  }, []);

  const login = useCallback(async (credentials: LoginCredentials) => {
    setIsLoggingIn(true);
    try {
      const result = await authService.login(credentials);
      setCurrentUser(result.user);
      setWaliChildren(result.waliChildren || []);
      return result.user;
    } finally {
      setIsLoggingIn(false);
    }
  }, []);

  const logout = useCallback(() => {
    clearAllCache();
    setCurrentUser(null);
    setWaliChildren([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        waliChildren,
        alert,
        isLoggingIn,
        login,
        logout,
        showAlert,
        clearAlert,
        getHomeRouteForRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return ctx;
}
