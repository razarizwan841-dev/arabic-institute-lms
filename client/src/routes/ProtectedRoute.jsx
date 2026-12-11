import { useContext } from 'react';
import { Navigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Loader } from '../components/common/Loader';
import '../components/common/Loader.css';

const ProtectedRoute = ({ roles, children }) => {
  const { user, loading } = useContext(AuthContext) || {};

  if (loading) {
    return <Loader />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user?.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export { ProtectedRoute };
