/**
 * Admin Routes
 * Mounted at /api/admin in server.js.
 *
 * POST /api/admin/login is public (and verifies role === 'ADMIN' in controller).
 * Every other route below requires valid JWT + ADMIN role via protect & authorizeRoles('ADMIN').
 */

const express = require('express');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  adminLogin,
  getDashboardData,
  getPlatformStats,
  getAllUsers,
  getUserDetails,
  updateUserRoleOrStatus,
  deleteUserByAdmin,
  getAdminFoods,
  getAdminGroceries,
  getAdminOrders,
  updateAdminOrderStatus,
  getAdminRatings,
  moderateRating,
  getAdminRides,
  updateAdminRide,
  deleteAdminRide,
  updateRideBookingStatus,
  getAdminSos,
  updateAdminSosStatus,
  getAnalytics,
  getAdminProfile,
  updateAdminProfile,
} = require('../controllers/adminController');

const router = express.Router();

// Dedicated Admin Login endpoint (verifies ADMIN role on backend)
router.post('/login', adminLogin);

// Protect all administrative routes below
router.use(protect, authorizeRoles('ADMIN'));

// Dashboard & Stats
router.get('/dashboard', getDashboardData);
router.get('/stats', getPlatformStats);

// User Management
router.get('/users', getAllUsers);
router.get('/users/:id', getUserDetails);
router.put('/users/:id/status', updateUserRoleOrStatus);
router.delete('/users/:id', deleteUserByAdmin);

// Catalog Views (CRUD mutations reuse /api/foods and /api/groceries which enforce VENDOR/ADMIN)
router.get('/foods', getAdminFoods);
router.get('/groceries', getAdminGroceries);

// Order Management
router.get('/orders', getAdminOrders);
router.put('/orders/:id/status', updateAdminOrderStatus);

// Ratings & Reviews Management
router.get('/ratings', getAdminRatings);
router.put('/ratings/:id/moderate', moderateRating);

// Ride & Booking Management
router.get('/rides', getAdminRides);
router.put('/rides/bookings/:id/status', updateRideBookingStatus);
router.put('/rides/:id', updateAdminRide);
router.delete('/rides/:id', deleteAdminRide);

// SOS Management
router.get('/sos', getAdminSos);
router.put('/sos/:id/status', updateAdminSosStatus);

// Analytics
router.get('/analytics', getAnalytics);

// Admin Profile
router.get('/profile', getAdminProfile);
router.put('/profile', updateAdminProfile);

module.exports = router;
