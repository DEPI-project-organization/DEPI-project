import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/auth-context';
import { homeForRole, isAdminRole } from '../../utils/role';

export function AuthLoadingScreen() {
  return (
    <div data-theme="student" className="flex min-h-screen items-center justify-center bg-bg">
      <p className="text-base font-semibold text-content-muted">جارٍ التحميل...</p>
    </div>
  );
}

export default function ProtectedRoute({ role, children }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const isAuthorized = role === 'admin' ? isAdminRole(user.role) : user.role === role;

  if (!isAuthorized) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }

  return children;
}
