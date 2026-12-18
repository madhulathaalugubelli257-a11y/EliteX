// App.jsx — Root component with all context providers, student routes, and Admin Portal routes
import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Chatbot from './components/chatbot/Chatbot';
import ProtectedRoute from './components/ProtectedRoute';
import AdminProtectedRoute from './components/admin/AdminProtectedRoute';
import VendorProtectedRoute from './components/vendor/VendorProtectedRoute';
import SplashScreen from './components/SplashScreen';

// Student-facing Pages
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import CampusEats from './pages/CampusEats';
import FoodDetail from './pages/FoodDetail';
import CampusRide from './pages/CampusRide';
import RideBooking from './pages/RideBooking';
import CampusMart from './pages/CampusMart';
import Cart from './pages/Cart';
import Orders from './pages/Orders';
import Profile from './pages/Profile';
import About from './pages/About';
import Contact from './pages/Contact';
import NotFound from './pages/NotFound';

// Admin Portal Pages
import AdminLogin from './pages/admin/AdminLogin';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';
import AdminFoods from './pages/admin/AdminFoods';
import AdminGroceries from './pages/admin/AdminGroceries';
import AdminOrders from './pages/admin/AdminOrders';
import AdminRatings from './pages/admin/AdminRatings';
import AdminRides from './pages/admin/AdminRides';
import AdminSos from './pages/admin/AdminSos';
import AdminAnalytics from './pages/admin/AdminAnalytics';
import AdminProfile from './pages/admin/AdminProfile';

// Vendor Portal Pages
import VendorLogin from './pages/vendor/VendorLogin';
import VendorDashboard from './pages/vendor/VendorDashboard';
import VendorFoods from './pages/vendor/VendorFoods';
import VendorGroceries from './pages/vendor/VendorGroceries';
import VendorOrders from './pages/vendor/VendorOrders';
import VendorProfile from './pages/vendor/VendorProfile';

function AppRoutesShell() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const isVendorRoute = location.pathname.startsWith('/vendor');

  if (isAdminRoute) {
    return (
      <Routes>
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/dashboard" element={<AdminProtectedRoute><AdminDashboard /></AdminProtectedRoute>} />
        <Route path="/admin/users" element={<AdminProtectedRoute><AdminUsers /></AdminProtectedRoute>} />
        <Route path="/admin/foods" element={<AdminProtectedRoute><AdminFoods /></AdminProtectedRoute>} />
        <Route path="/admin/groceries" element={<AdminProtectedRoute><AdminGroceries /></AdminProtectedRoute>} />
        <Route path="/admin/orders" element={<AdminProtectedRoute><AdminOrders /></AdminProtectedRoute>} />
        <Route path="/admin/ratings" element={<AdminProtectedRoute><AdminRatings /></AdminProtectedRoute>} />
        <Route path="/admin/rides" element={<AdminProtectedRoute><AdminRides /></AdminProtectedRoute>} />
        <Route path="/admin/sos" element={<AdminProtectedRoute><AdminSos /></AdminProtectedRoute>} />
        <Route path="/admin/analytics" element={<AdminProtectedRoute><AdminAnalytics /></AdminProtectedRoute>} />
        <Route path="/admin/profile" element={<AdminProtectedRoute><AdminProfile /></AdminProtectedRoute>} />
        <Route path="*" element={<Navigate to="/admin/login" replace />} />
      </Routes>
    );
  }

  if (isVendorRoute) {
    return (
      <Routes>
        <Route path="/vendor" element={<Navigate to="/vendor/dashboard" replace />} />
        <Route path="/vendor/login" element={<VendorLogin />} />
        <Route path="/vendor/dashboard" element={<VendorProtectedRoute><VendorDashboard /></VendorProtectedRoute>} />
        <Route path="/vendor/foods" element={<VendorProtectedRoute><VendorFoods /></VendorProtectedRoute>} />
        <Route path="/vendor/groceries" element={<VendorProtectedRoute><VendorGroceries /></VendorProtectedRoute>} />
        <Route path="/vendor/orders" element={<VendorProtectedRoute><VendorOrders /></VendorProtectedRoute>} />
        <Route path="/vendor/profile" element={<VendorProtectedRoute><VendorProfile /></VendorProtectedRoute>} />
        <Route path="*" element={<Navigate to="/vendor/dashboard" replace />} />
      </Routes>
    );
  }

  return (
    <div className="app-shell">
      <Navbar />
      <main className="page-content">
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />

          {/* Protected routes — require login */}
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/eats" element={<ProtectedRoute><CampusEats /></ProtectedRoute>} />
          <Route path="/eats/:id" element={<ProtectedRoute><FoodDetail /></ProtectedRoute>} />
          <Route path="/ride" element={<ProtectedRoute><CampusRide /></ProtectedRoute>} />
          <Route path="/ride/:id" element={<ProtectedRoute><RideBooking /></ProtectedRoute>} />
          <Route path="/mart" element={<ProtectedRoute><CampusMart /></ProtectedRoute>} />
          <Route path="/cart" element={<ProtectedRoute><Cart /></ProtectedRoute>} />
          <Route path="/orders" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />

          {/* 404 catch-all */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      {/* AI Chatbot — floating widget, visible on all student pages */}
      <Chatbot />
    </div>
  );
}

export default function App() {
  const isInitialAdminPath = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin');
  const [showSplash, setShowSplash] = useState(!isInitialAdminPath);

  if (showSplash) {
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <CartProvider>
            <BrowserRouter>
              <AppRoutesShell />
            </BrowserRouter>
          </CartProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
