import { createContext, useContext, useEffect, useState } from 'react';
import { me, logout as logoutService, hasSession, clearSession } from '../services/authService';

const AuthContext = createContext(null);

const useAuth = () => useContext(AuthContext);

const AuthContextProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const checkSession = async () => {
      // UX-S1-FIX: /auth/me sirf logged-in (session flag) par call karo —
      // logout ke baad app load par console 401 band
      if (!hasSession()) {
        if (!cancelled) {
          setUser(null);
          setUnreadCount(0);
          setLoading(false);
        }
        return;
      }
      try {
        const response = await me();
        if (!cancelled) {
          const data = response?.data || {};
          setUser(data.user ?? null);
          setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : 0);
        }
      } catch (error) {
        if (!cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    checkSession();

    return () => {
      cancelled = true;
    };
  }, []);

  const refreshUser = async () => {
    const response = await me();
    const data = response?.data || {};
    const nextUser = data.user ?? null;
    setUser(nextUser);
    setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : 0);
    return nextUser;
  };

  const logout = async () => {
    try {
      await logoutService();
    } catch (error) {
      // local user state clear karna hi zaroori hai
    }
    clearSession(); // logout ke baad agla boot /auth/me na maange
    setUser(null);
    setUnreadCount(0);
  };

  const value = { user, isAuthenticated: Boolean(user), loading, logout, unreadCount, setUnreadCount, refreshUser };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export { AuthContext, AuthContextProvider, useAuth };
