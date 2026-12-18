// VendorLayout.jsx — Dedicated Vendor Portal shell preserving EliteX design
import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import '../../styles/Admin.css';

const vendorNav = [
  { to: '/vendor/dashboard', icon: '📊', label: 'Dashboard' },
  { to: '/vendor/foods', icon: '🍱', label: 'My Foods' },
  { to: '/vendor/groceries', icon: '🛒', label: 'My Groceries' },
  { to: '/vendor/orders', icon: '📦', label: 'Incoming Orders' },
  { to: '/vendor/profile', icon: '🏪', label: 'Vendor Profile' },
];

export default function VendorLayout({
  children,
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search my listings...',
}) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="admin-shell">
      <div
        className={`admin-sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Vendor navigation">
        <div className="admin-sidebar-header">
          <Link to="/vendor/dashboard" className="admin-sidebar-brand" onClick={() => setSidebarOpen(false)}>
            <img
              src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRHTo9U4w2XPgkpypJ0IpfI-_6ETZJK3LWQkA&s"
              alt="EliteX Logo"
            />
            <span>EliteX <small className="badge badge-success">Vendor</small></span>
          </Link>
        </div>

        <nav className="admin-nav-list">
          {vendorNav.map((item) => (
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
            ← Home
          </Link>
          <button type="button" className="btn btn-danger btn-sm w-full" onClick={handleLogout}>
            🚪 Sign Out
          </button>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-menu-toggle"
              onClick={() => setSidebarOpen((p) => !p)}
              aria-label="Toggle vendor navigation menu"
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
                  aria-label="Vendor search"
                />
              </div>
            )}
          </div>

          <div className="admin-topbar-right">
            <button
              type="button"
              className="theme-btn"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light' ? '🌙' : '☀️'}
            </button>

            <Link to="/vendor/profile" className="admin-profile-pill">
              <span>{user?.avatar || '👨‍🍳'}</span>
              <span className="admin-profile-meta">
                <strong>{user?.name || 'Vendor'}</strong>
                <small>{user?.role}</small>
              </span>
            </Link>
          </div>
        </header>

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
