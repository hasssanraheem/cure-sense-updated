import React, { createContext, useContext, useEffect, useState } from 'react';
import { authApi, clearTokens, saveTokens } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) { setLoading(false); return; }
    authApi.me()
      .then(({ data }) => setUser(data.data))
      .catch(() => clearTokens())
      .finally(() => setLoading(false));
  }, []);

  const register = async (payload) => {
    const { data } = await authApi.register(payload);
    const { accessToken, refreshToken, user: u } = data.data;
    saveTokens(accessToken, refreshToken);
    setUser(u);
    return u;
  };

  const login = async (email, password) => {
    const { data } = await authApi.login(email, password);
    const { accessToken, refreshToken, user: u } = data.data;
    saveTokens(accessToken, refreshToken);
    setUser(u);
    return u;
  };

  const logout = async () => {
    try { await authApi.logout(); } catch { /* ignore */ }
    clearTokens();
    setUser(null);
  };

  const refreshUser = async () => {
    const { data } = await authApi.me();
    setUser(data.data);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
