/**
 * Ride & Ride Booking Routes (EliteRide)
 * Mounted at /api/rides in server.js.
 */

const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  getAllRides,
  getRideById,
  createRide,
  updateRide,
  deleteRide,
  createRideBooking,
  getMyRideBookings,
  getRideBookingById,
  getDriverRideBookings,
  updateDriverBookingStatus,
  cancelRideBooking,
} = require('../controllers/rideController');

const router = express.Router();

// Booking routes defined before '/:id' so 'bookings' is not treated as an ID
router.get('/bookings/my', protect, getMyRideBookings);
router.get('/bookings/:id', protect, getRideBookingById);
router.post('/bookings', protect, createRideBooking);
router.put('/bookings/:id/status', protect, updateDriverBookingStatus);
router.put('/bookings/:id/cancel', protect, cancelRideBooking);

// Ride listings
router.get('/', getAllRides);
router.get('/:id/bookings', protect, getDriverRideBookings);
router.get('/:id', getRideById);
router.post('/', protect, createRide);
router.put('/:id', protect, updateRide);
router.delete('/:id', protect, deleteRide);

module.exports = router;
