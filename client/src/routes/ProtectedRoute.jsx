import { useContext } from 'react';
import { Navigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Loader } from '../components/common/Loader';
import { NotFound } from '../pages/public/NotFound';
import '../components/common/Loader.css';

const ProtectedRoute = ({ roles, children, unauth = 'redirect' }) => {
  const { user, loading } = useContext(AuthContext) || {};

  if (loading) {
    return <Loader />;
  }

  if (!user) {
    if (unauth === 'notfound') {
      return <NotFound />;
    }
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(user?.role)) {
    return <NotFound />;
  }

  return children;
};

export { ProtectedRoute };
