import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await api.get('/auth/me');
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email, password) => {
    const me = await api.post('/auth/login', { email, password });
    setUser(me);
    return me;
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function can(user, action) {
  if (!user) return false;
  const role = user.role;
  switch (action) {
    case 'view':
      return ['Admin', 'Editor', 'Viewer'].includes(role);
    case 'edit':
      return ['Admin', 'Editor'].includes(role);
    case 'delete':
      return ['Admin', 'Editor'].includes(role);
    case 'trash':
    case 'restore':
    case 'audit':
    case 'manageUsers':
      return role === 'Admin';
    default:
      return false;
  }
}
