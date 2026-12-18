// VendorProtectedRoute.jsx — Restricts /vendor/* pages to authenticated VENDOR users
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function VendorProtectedRoute({ children }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/vendor/login" state={{ from: location }} replace />;
  }

  if (user?.role !== 'VENDOR') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
