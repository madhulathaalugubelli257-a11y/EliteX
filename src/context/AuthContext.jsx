// AuthContext.jsx
// Provides authentication state throughout the app backed by the EliteX Express/MongoDB API
import { createContext, useContext, useState, useEffect } from 'react';
import {
  loginApi,
  adminLoginApi,
  vendorLoginApi,
  registerApi,
  getCurrentUserApi,
  updateProfileApi,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Initialize user from localStorage on first render
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('elitex_token');
    const storedUser = localStorage.getItem('elitex_user');
    if (token && storedUser) {
      try {
        return JSON.parse(storedUser);
      } catch {
        return null;
      }
    }
    return null;
  });

  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Derived: check if authenticated
  const isAuthenticated = !!user;

  // Refresh current user from backend when a stored JWT token exists
  useEffect(() => {
    const token = localStorage.getItem('elitex_token');
    if (!token) return;

    let active = true;
    getCurrentUserApi()
      .then((data) => {
        if (active && data?.user) {
          localStorage.setItem('elitex_user', JSON.stringify(data.user));
          setUser(data.user);
        }
      })
      .catch((err) => {
        if (active && (err.status === 401 || err.status === 403)) {
          localStorage.removeItem('elitex_token');
          localStorage.removeItem('elitex_user');
          setUser(null);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Backend login
  const login = async (email, password) => {
    setLoading(true);
    setAuthError('');
    try {
      const data = await loginApi(email, password);
      localStorage.setItem('elitex_token', data.token);
      localStorage.setItem('elitex_user', JSON.stringify(data.user));
      setUser(data.user);
      setLoading(false);
      return data.user;
    } catch (error) {
      setAuthError(error.message || 'Invalid email or password.');
      setLoading(false);
      throw error;
    }
  };

  // Dedicated Admin Portal login (verifies ADMIN role on backend)
  const adminLogin = async (email, password, rememberMe = false) => {
    setLoading(true);
    setAuthError('');
    try {
      const data = await adminLoginApi(email, password, rememberMe);
      localStorage.setItem('elitex_token', data.token);
      localStorage.setItem('elitex_user', JSON.stringify(data.user));
      setUser(data.user);
      setLoading(false);
      return data.user;
    } catch (error) {
      setAuthError(error.message || 'Admin authentication failed.');
      setLoading(false);
      throw error;
    }
  };

  // Dedicated Vendor Portal login (verifies VENDOR role on backend)
  const vendorLogin = async (email, password) => {
    setLoading(true);
    setAuthError('');
    try {
      const data = await vendorLoginApi(email, password);
      localStorage.setItem('elitex_token', data.token);
      localStorage.setItem('elitex_user', JSON.stringify(data.user));
      setUser(data.user);
      setLoading(false);
      return data.user;
    } catch (error) {
      setAuthError(error.message || 'Vendor authentication failed.');
      setLoading(false);
      throw error;
    }
  };

  // Backend registration (assigns STUDENT role on backend)
  const register = async (name, email, password, college) => {
    setLoading(true);
    setAuthError('');
    try {
      const data = await registerApi({ name, email, password, college });
      if (data.token) {
        localStorage.setItem('elitex_token', data.token);
      }
      localStorage.setItem('elitex_user', JSON.stringify(data.user));
      setUser(data.user);
      setLoading(false);
      return data.user;
    } catch (error) {
      setAuthError(error.message || 'Registration failed.');
      setLoading(false);
      throw error;
    }
  };

  // Logout — clears localStorage
  const logout = () => {
    localStorage.removeItem('elitex_token');
    localStorage.removeItem('elitex_user');
    setUser(null);
  };

  // Update profile in MongoDB
  const updateProfile = async (updates) => {
    try {
      const data = await updateProfileApi(updates);
      localStorage.setItem('elitex_user', JSON.stringify(data.user));
      setUser(data.user);
      return data.user;
    } catch (error) {
      setAuthError(error.message || 'Failed to update profile.');
      throw error;
    }
  };

  // Update local user state (used by AdminProfile after /api/admin/profile updates)
  const syncUser = (updatedUser) => {
    localStorage.setItem('elitex_user', JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        loading,
        authError,
        login,
        adminLogin,
        vendorLogin,
        register,
        logout,
        updateProfile,
        syncUser,
        setAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Custom hook for using auth
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
