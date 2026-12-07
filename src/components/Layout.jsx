import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';

export function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <NavLink to="/" className="brand">مين طالب شو؟</NavLink>
        <nav className="nav" aria-label="القائمة الرئيسية">
          <NavLink to="/" end>المطاعم</NavLink>
          <NavLink to="/orders">طلباتي</NavLink>
          <NavLink to="/orders/new">طلب جديد</NavLink>
          {isAdmin && <NavLink to="/admin/restaurants">إدارة المطاعم</NavLink>}
        </nav>
        <div className="user-box">
          <span>{user?.name}</span>
          <button className="btn btn-ghost" type="button" onClick={handleLogout}>
            تسجيل الخروج
          </button>
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
