import { createContext, useContext, useEffect, useState } from 'react';
import { api, errorMessage } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUser = async () => {
    if (!localStorage.getItem('access_token')) { setLoading(false); return; }
    try { setUser((await api.get('/accounts/me/')).data); }
    catch { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); setUser(null); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    loadUser();
    const expired = () => setUser(null);
    window.addEventListener('auth-expired', expired);
    return () => window.removeEventListener('auth-expired', expired);
  }, []);

  const login = async (credentials) => {
    const tokens = (await api.post('/accounts/login/', credentials)).data;
    localStorage.setItem('access_token', tokens.access);
    localStorage.setItem('refresh_token', tokens.refresh);
    const profile = (await api.get('/accounts/me/')).data;
    setUser(profile);
    return profile;
  };

  const register = async (payload) => {
    await api.post('/accounts/register/', payload);
    return login({ username: payload.username, password: payload.password });
  };

  const logout = async () => {
    const refresh = localStorage.getItem('refresh_token');
    try { if (refresh) await api.post('/accounts/logout/', { refresh }); } catch { /* local logout still succeeds */ }
    localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); setUser(null);
  };

  return <AuthContext.Provider value={{ user, loading, login, register, logout, errorMessage }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
