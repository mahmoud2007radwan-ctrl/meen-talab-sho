import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { Loading } from './States.jsx';

export function ProtectedRoute({ adminOnly = false }) {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <Loading text="جارٍ التحقق ..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (adminOnly && user.role !== 'admin') {
    return (
      <div className="alert error">
        <p>هذه الصفحة للأدمن .</p>
      </div>
    );
  }
  return <Outlet />;
}

export function GuestRoute() {
  const { user, status } = useAuth();
  if (status === 'loading') return <Loading />;
  if (user) return <Navigate to="/" replace />;
  return <Outlet />;
}
