// AdminLayout.jsx — SaaS Admin shell with sidebar, top bar, notifications, and profile menu
import { useState, useEffect } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { getAdminDashboardApi } from '../../services/api';
import '../../styles/Admin.css';

const navItems = [
  { to: '/admin/dashboard', icon: '📊', label: 'Dashboard' },
  { to: '/admin/users', icon: '👥', label: 'Users' },
  { to: '/admin/foods', icon: '🍱', label: 'Foods' },
  { to: '/admin/groceries', icon: '🛒', label: 'Groceries' },
  { to: '/admin/orders', icon: '📦', label: 'Order Management' },
  { to: '/admin/ratings', icon: '⭐', label: 'Ratings & Reviews' },
  { to: '/admin/rides', icon: '🛵', label: 'Rides' },
  { to: '/admin/sos', icon: '🚨', label: 'SOS Management' },
  { to: '/admin/analytics', icon: '📈', label: 'Analytics' },
  { to: '/admin/profile', icon: '🛡️', label: 'Admin Profile' },
];

export default function AdminLayout({ children, searchValue = '', onSearchChange, searchPlaceholder = 'Search admin...' }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState({
    pendingOrdersCount: 0,
    lowStockCount: 0,
    flaggedRatingsCount: 0,
    lowStockItems: [],
  });

  useEffect(() => {
    let active = true;
    getAdminDashboardApi()
      .then((data) => {
        if (active && data?.notifications) {
          setNotifications(data.notifications);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const totalAlerts =
    (notifications.pendingOrdersCount || 0) +
    (notifications.lowStockCount || 0) +
    (notifications.flaggedRatingsCount || 0) +
    (notifications.activeSosCount || 0);

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  return (
    <div className="admin-shell">
      <div
        className={`admin-sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Admin navigation">
        <div className="admin-sidebar-header">
          <Link to="/admin/dashboard" className="admin-sidebar-brand" onClick={() => setSidebarOpen(false)}>
            <img
              src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRHTo9U4w2XPgkpypJ0IpfI-_6ETZJK3LWQkA&s"
              alt="EliteX Logo"
            />
            <span>EliteX <small className="badge badge-primary">Admin</small></span>
          </Link>
        </div>

        <nav className="admin-nav-list">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <Link to="/" className="btn btn-secondary btn-sm w-full">
            ← Student Site
          </Link>
          <button type="button" className="btn btn-danger btn-sm w-full" onClick={handleLogout}>
            🚪 Sign Out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-menu-toggle"
              onClick={() => setSidebarOpen((p) => !p)}
              aria-label="Toggle navigation menu"
            >
              ☰
            </button>

            {onSearchChange && (
              <div className="admin-topbar-search">
                <span>🔍</span>
                <input
                  type="search"
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label="Search current admin section"
                />
              </div>
            )}
          </div>

          <div className="admin-topbar-right">
            <button
              type="button"
              className="admin-icon-btn"
              onClick={toggleTheme}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              aria-label="Toggle color theme"
            >
              {theme === 'light' ? '🌙' : '☀️'}
            </button>

            {/* Notifications Area */}
            <div className="admin-popover-wrap">
              <button
                type="button"
                className="admin-icon-btn"
                onClick={() => setNotifOpen((p) => !p)}
                aria-label="Admin notifications"
              >
                🔔
                {totalAlerts > 0 && (
                  <span className="admin-notif-dot">{totalAlerts > 99 ? '99+' : totalAlerts}</span>
                )}
              </button>
              {notifOpen && (
                <div className="admin-popover">
                  <h4>Platform Alerts</h4>
                  <Link
                    to="/admin/orders"
                    className="admin-notif-item"
                    onClick={() => setNotifOpen(false)}
                  >
                    <span>📦 Active orders</span>
                    <strong>{notifications.pendingOrdersCount}</strong>
                  </Link>
                  <Link
                    to="/admin/groceries"
                    className="admin-notif-item"
                    onClick={() => setNotifOpen(false)}
                  >
                    <span>🛒 Low stock items</span>
                    <strong>{notifications.lowStockCount}</strong>
                  </Link>
                  <Link
                    to="/admin/ratings"
                    className="admin-notif-item"
                    onClick={() => setNotifOpen(false)}
                  >
                    <span>🚩 Flagged reviews</span>
                    <strong>{notifications.flaggedRatingsCount}</strong>
                  </Link>
                  <Link
                    to="/admin/sos"
                    className="admin-notif-item"
                    onClick={() => setNotifOpen(false)}
                  >
                    <span>🚨 Active SOS logs</span>
                    <strong>{notifications.activeSosCount || 0}</strong>
                  </Link>
                </div>
              )}
            </div>

            <Link to="/admin/profile" className="admin-profile-pill">
              <span>{user?.avatar || '🛡️'}</span>
              <span>{user?.name?.split(' ')[0] || 'Admin'}</span>
            </Link>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
