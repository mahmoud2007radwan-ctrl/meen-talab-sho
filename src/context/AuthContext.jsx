import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/index.js';
import { setUnauthorizedHandler, TOKEN_KEY } from '../services/api.js';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // loading أثناء التحقق من الجلسة عند فتح الصفحة أو Refresh.
  const [status, setStatus] = useState('loading');

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!sessionStorage.getItem(TOKEN_KEY)) {
        setStatus('ready');
        return;
      }
      try {
        const data = await authApi.me();
        if (active) setUser(data.user);
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setStatus('ready');
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(async (email, password) => {
    const data = await authApi.login({ email, password });
    sessionStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback((body) => authApi.register(body), []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // نمسح الجلسة محليا حتى لو فشل طلب الخروج.
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, status, isAdmin: user?.role === 'admin', login, register, logout }),
    [user, status, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
