import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth, can } from '../lib/AuthContext.jsx';

const linkClass = ({ isActive }) =>
  'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ' +
  (isActive ? 'bg-brand-50 text-brand-700' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900');

export default function Nav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <span style={{ fontFamily: 'var(--font-serif)' }} className="text-lg font-semibold text-gray-900">
            Book Intake
          </span>
          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={linkClass}>
              Dashboard
            </NavLink>
            <NavLink to="/books" className={linkClass}>
              Records
            </NavLink>
            <NavLink to="/books/new" className={linkClass}>
              New Intake
            </NavLink>
            {can(user, 'trash') && (
              <NavLink to="/trash" className={linkClass}>
                Trash
              </NavLink>
            )}
            {can(user, 'audit') && (
              <NavLink to="/audit" className={linkClass}>
                Audit Log
              </NavLink>
            )}
            {can(user, 'manageUsers') && (
              <NavLink to="/users" className={linkClass}>
                Users
              </NavLink>
            )}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right leading-tight">
            <div className="text-sm font-medium text-gray-900">{user.fullName}</div>
            <div className="text-xs text-gray-500">{user.role}</div>
          </div>
          <button onClick={handleLogout} className="btn-ghost">
            Log out
          </button>
        </div>
      </div>
    </header>
  );
}
