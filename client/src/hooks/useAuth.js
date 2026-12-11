import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

const useAuth = () => {
  const context = useContext(AuthContext);
  const user = context?.user;
  const isAuthenticated = Boolean(user);
  const logout = context?.logout;
  const unreadCount = context?.unreadCount ?? 0;
  const setUnreadCount = context?.setUnreadCount;
  return { user, isAuthenticated, logout, unreadCount, setUnreadCount };
};

export { useAuth };
