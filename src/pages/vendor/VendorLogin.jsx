// VendorLogin.jsx — Dedicated Vendor Portal Login (/vendor/login)
import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import '../../styles/Admin.css';

export default function VendorLogin() {
  const { user, isAuthenticated, vendorLogin, loading, authError, setAuthError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/vendor/dashboard';

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (isAuthenticated && user?.role === 'VENDOR') {
      navigate('/vendor/dashboard', { replace: true });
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
    if (!form.email.trim() || !form.password) {
      setLocalError('Please enter your vendor email and password.');
      return;
    }
    try {
      await vendorLogin(form.email.trim(), form.password);
      navigate(from, { replace: true });
    } catch {
      // Handled in AuthContext
    }
  };

  const errorMessage = localError || authError;

  return (
    <div className="admin-login-page">
      <aside className="admin-login-aside">
        <div className="admin-brand-row">
          <img
            src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRHTo9U4w2XPgkpypJ0IpfI-_6ETZJK3LWQkA&s"
            alt="EliteX Logo"
            className="admin-brand-logo"
          />
          <span className="admin-brand-title">
            EliteX <span className="admin-pill-tag">Vendor Portal</span>
          </span>
        </div>

        <div className="admin-aside-copy">
          <h1>Campus Vendor Storefront Control</h1>
          <p>
            Manage your own EliteEats dishes and EliteMart inventory, update stock availability,
            and fulfill incoming student orders securely.
          </p>
          <div className="admin-aside-highlights">
            <div className="admin-highlight-chip">🍱 Manage Owned Food Listings</div>
            <div className="admin-highlight-chip">🛒 Update Grocery Stock</div>
            <div className="admin-highlight-chip">📦 Track Incoming Orders</div>
            <div className="admin-highlight-chip">🔐 Ownership-Protected APIs</div>
          </div>
        </div>

        <div className="admin-aside-footer">
          Protected by backend VENDOR role authorization. Students and other vendors cannot edit your listings.
        </div>
      </aside>

      <main className="admin-login-main">
        <div className="admin-login-card">
          <h2>Vendor Sign In</h2>
          <p className="admin-login-sub">Sign in with your verified EliteX VENDOR account.</p>

          {errorMessage && (
            <div className="admin-alert admin-alert-error" role="alert">
              ❌ {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            <div className="input-group">
              <label htmlFor="vendor-email">Vendor Email</label>
              <input
                id="vendor-email"
                type="email"
                name="email"
                className="input-field"
                placeholder="vendor@elitex.app"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />
            </div>

            <div className="input-group">
              <label htmlFor="vendor-password">Password</label>
              <div className="password-wrap">
                <input
                  id="vendor-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  className="input-field"
                  placeholder="Enter vendor password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary w-full auth-submit-btn" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In to Vendor Portal →'}
            </button>
          </form>

          <div className="admin-login-links">
            <Link to="/login">← Student Login</Link>
            <Link to="/admin/login">Admin Login →</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
