import { createContext, useContext, useEffect, useState } from 'react';
import { setAdminToken } from '../services/api';

const AuthContext = createContext(null);
const STORAGE_KEY = 'ticketbox_admin_token';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(STORAGE_KEY));
  const [admin, setAdmin] = useState(null);

  useEffect(() => {
    setAdminToken(token);
  }, [token]);

  function login(newToken, adminInfo) {
    localStorage.setItem(STORAGE_KEY, newToken);
    setToken(newToken);
    setAdmin(adminInfo);
  }

  function logout() {
    localStorage.removeItem(STORAGE_KEY);
    setToken(null);
    setAdmin(null);
  }

  return (
    <AuthContext.Provider value={{ token, admin, isAuthenticated: !!token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
