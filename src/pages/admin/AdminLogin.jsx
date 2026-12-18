// AdminLogin.jsx — Dedicated Admin Portal Login (/admin/login)
import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import '../../styles/Admin.css';

export default function AdminLogin() {
  const { user, isAuthenticated, adminLogin, loading, authError, setAuthError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/admin/dashboard';

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [localError, setLocalError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Redirect if already signed in as ADMIN
  useEffect(() => {
    if (isAuthenticated && user?.role === 'ADMIN') {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleChange = (e) => {
    setAuthError('');
    setLocalError('');
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    setSuccessMsg('');

    if (!form.email.trim() || !form.password) {
      setLocalError('Please enter your administrator email and password.');
      return;
    }

    try {
      await adminLogin(form.email.trim(), form.password, rememberMe);
      setSuccessMsg('Authenticated. Redirecting to Admin Dashboard...');
      navigate(from, { replace: true });
    } catch {
      // Error message is handled in AuthContext
    }
  };

  const errorMessage = localError || authError;

  return (
    <div className="admin-login-page">
      {/* Left Branded Panel */}
      <aside className="admin-login-aside">
        <div className="admin-brand-row">
          <img
            src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRHTo9U4w2XPgkpypJ0IpfI-_6ETZJK3LWQkA&s"
            alt="EliteX Logo"
            className="admin-brand-logo"
          />
          <span className="admin-brand-title">
            EliteX <span className="admin-pill-tag">Admin Portal</span>
          </span>
        </div>

        <div className="admin-aside-copy">
          <h1>Central Campus Operations Control</h1>
          <p>
            Manage registered users, food & grocery catalogs, live orders, student reviews,
            campus rides, and real-time MongoDB analytics from one secure dashboard.
          </p>

          <div className="admin-aside-highlights">
            <div className="admin-highlight-chip">🔐 Role-Verified JWT Auth</div>
            <div className="admin-highlight-chip">📦 Live Order Tracking</div>
            <div className="admin-highlight-chip">⭐ Review Moderation</div>
            <div className="admin-highlight-chip">📈 MongoDB Aggregations</div>
          </div>
        </div>

        <div className="admin-aside-footer">
          Protected by backend ADMIN authorization middleware. Student & vendor accounts cannot access this portal.
        </div>
      </aside>

      {/* Right Sign-In Form */}
      <main className="admin-login-main">
        <div className="admin-login-card">
          <h2>Administrator Sign In</h2>
          <p className="admin-login-sub">Sign in with your verified EliteX ADMIN account.</p>

          {errorMessage && (
            <div className="admin-alert admin-alert-error" role="alert">
              ❌ {errorMessage}
            </div>
          )}

          {successMsg && (
            <div className="admin-alert admin-alert-success" role="status">
              ✅ {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="input-group">
              <label htmlFor="admin-email">Email Address</label>
              <input
                id="admin-email"
                type="email"
                name="email"
                className="input-field"
                placeholder="admin@institution.edu"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />
            </div>

            <div className="input-group">
              <label htmlFor="admin-password">Password</label>
              <div className="password-wrap">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  className="input-field"
                  placeholder="Enter admin password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            <div className="admin-remember-row">
              <label className="admin-checkbox-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Keep me signed in (30 days)</span>
              </label>
            </div>

            <button
              id="admin-login-submit"
              type="submit"
              className="btn btn-primary w-full auth-submit-btn"
              disabled={loading}
            >
              {loading ? 'Verifying credentials...' : 'Sign In to Admin Portal →'}
            </button>
          </form>

          <Link to="/" className="admin-back-link">
            ← Back to EliteX Student App
          </Link>
        </div>
      </main>
    </div>
  );
}
