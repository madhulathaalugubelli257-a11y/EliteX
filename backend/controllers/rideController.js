/**
 * Ride & Ride Booking Controller (EliteRide)
 *
 * Handles searching/filtering campus ride listings, publishing rides,
 * creating ride bookings, and retrieving a user's ride booking history.
 */

const mongoose = require('mongoose');
const Ride = require('../models/Ride');
const RideBooking = require('../models/RideBooking');

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Helper to look up a ride by MongoDB ObjectId or legacyId ('ride1').
 */
const findRideByIdOrLegacy = async (idParam) => {
  if (mongoose.Types.ObjectId.isValid(idParam)) {
    const byId = await Ride.findById(idParam);
    if (byId) return byId;
  }
  return Ride.findOne({ legacyId: idParam });
};

/**
 * @desc    Get available ride listings with search, filtering, sorting, and pagination
 * @route   GET /api/rides
 * @access  Public
 */
const getAllRides = async (req, res) => {
  try {
    const {
      search,
      route,
      pooling,
      date,
      time,
      availableOnly,
      maxFare,
      minSeats,
      page: pageQuery,
      limit: limitQuery,
    } = req.query;

    const filter = {};

    if (route && route !== 'All') {
      filter.route = route;
    }

    if (pooling === 'true') {
      filter.pooling = true;
    }

    if (date && String(date).trim() !== '') {
      filter.date = { $regex: escapeRegex(String(date).trim()), $options: 'i' };
    }

    if (time && String(time).trim() !== '') {
      filter.time = { $regex: escapeRegex(String(time).trim()), $options: 'i' };
    }

    if (availableOnly === 'true') {
      filter.availableSeats = { $gte: 1 };
    }

    if (maxFare !== undefined && maxFare !== '') {
      const maxFareNum = Number(maxFare);
      if (Number.isNaN(maxFareNum)) {
        return res.status(400).json({ success: false, message: 'maxFare must be a valid number.' });
      }
      filter.farePerSeat = { $lte: maxFareNum };
    }

    if (minSeats !== undefined && minSeats !== '') {
      const minSeatsNum = Number(minSeats);
      if (Number.isNaN(minSeatsNum)) {
        return res.status(400).json({ success: false, message: 'minSeats must be a valid number.' });
      }
      filter.availableSeats = { ...(filter.availableSeats || {}), $gte: minSeatsNum };
    }

    if (search && String(search).trim() !== '') {
      const pattern = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      filter.$or = [{ from: pattern }, { to: pattern }, { driverName: pattern }];
    }

    const page = Math.max(1, parseInt(pageQuery, 10) || 1);
    const limit = Math.max(1, parseInt(limitQuery, 10) || 50);
    const skip = (page - 1) * limit;

    const rides = await Ride.find(filter)
      .sort({ farePerSeat: 1, createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Ride.countDocuments(filter);

    return res.status(200).json({
      success: true,
      count: rides.length,
      total,
      page,
      limit,
      rides,
    });
  } catch (error) {
    console.error('Get rides error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching rides.',
    });
  }
};

/**
 * @desc    Get single ride listing by ID
 * @route   GET /api/rides/:id
 * @access  Public
 */
const getRideById = async (req, res) => {
  try {
    const ride = await findRideByIdOrLegacy(req.params.id);
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: 'Ride not found.',
      });
    }

    return res.status(200).json({
      success: true,
      ride,
    });
  } catch (error) {
    console.error('Get ride by ID error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching ride.',
    });
  }
};

/**
 * @desc    Publish a new ride listing
 * @route   POST /api/rides
 * @access  Private
 */
const createRide = async (req, res) => {
  try {
    const {
      vehicle,
      vehicleNumber,
      from,
      to,
      date,
      time,
      availableSeats,
      totalSeats,
      farePerSeat,
      distance,
      duration,
      pooling,
      tags,
      route,
    } = req.body || {};

    if (!vehicle || !vehicleNumber || !from || !to || !date || !time || farePerSeat === undefined) {
      return res.status(400).json({
        success: false,
        message: 'vehicle, vehicleNumber, from, to, date, time, and farePerSeat are required.',
      });
    }

    const seats = Number(totalSeats || availableSeats || 1);
    const ride = await Ride.create({
      driverUser: req.user.id,
      driverName: req.user.name,
      vehicle,
      vehicleNumber,
      from,
      to,
      date,
      time,
      availableSeats: Number(availableSeats || seats),
      totalSeats: seats,
      farePerSeat: Number(farePerSeat),
      distance,
      duration,
      pooling: Boolean(pooling),
      tags: Array.isArray(tags) ? tags : [],
      route: route || 'Inter-Campus',
    });

    return res.status(201).json({
      success: true,
      message: 'Ride published successfully.',
      ride,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Invalid ride data.';
      return res.status(400).json({ success: false, message: firstMessage });
    }
    console.error('Create ride error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error creating ride.',
    });
  }
};

/**
 * @desc    Book a ride (from CampusRide step flow or RideBooking listing page)
 * @route   POST /api/rides/bookings
 * @access  Private
 */
const createRideBooking = async (req, res) => {
  try {
    const {
      rideId,
      pickupName,
      destName,
      vehicleName,
      sharingLabel,
      fare,
      distance,
      eta,
      driverName,
      driverAvatar,
      driverRating,
      driverPlate,
      pickupPoint,
      note,
      splitPeople,
    } = req.body || {};

    if (!pickupName || !destName || (!rideId && fare === undefined) || !driverName) {
      return res.status(400).json({
        success: false,
        message: 'pickupName, destName, fare, and driverName are required.',
      });
    }

    let linkedRide = null;
    let verifiedFare = Number(fare);

    if (rideId) {
      const targetRide = await findRideByIdOrLegacy(String(rideId));
      if (!targetRide) {
        return res.status(404).json({
          success: false,
          message: 'Selected ride listing not found.',
        });
      }

      if (targetRide.driverUser && targetRide.driverUser.toString() === req.user.id) {
        return res.status(400).json({
          success: false,
          message: 'You cannot book your own published ride.',
        });
      }

      // Atomically reserve 1 seat only if at least 1 seat is currently available
      linkedRide = await Ride.findOneAndUpdate(
        { _id: targetRide._id, availableSeats: { $gte: 1 } },
        { $inc: { availableSeats: -1 } },
        { new: true }
      );

      if (!linkedRide) {
        return res.status(400).json({
          success: false,
          message: 'No seats left on this ride.',
        });
      }

      const splitCount = Math.max(1, Math.min(6, parseInt(splitPeople, 10) || 1));
      verifiedFare = Math.ceil(Number(linkedRide.farePerSeat) / splitCount);
    }

    const booking = await RideBooking.create({
      bookingNumber: `RIDE-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
      user: req.user.id,
      ride: linkedRide ? linkedRide._id : null,
      pickupName,
      destName,
      vehicleName: vehicleName || (linkedRide ? linkedRide.vehicle : ''),
      sharingLabel: sharingLabel || 'Solo',
      fare: verifiedFare,
      distance: distance ? String(distance) : (linkedRide ? linkedRide.distance : ''),
      eta: Number(eta) || 5,
      driverName,
      driverAvatar: driverAvatar || '🧑‍🦱',
      driverRating: Number(driverRating) || 4.8,
      driverPlate: driverPlate || (linkedRide ? linkedRide.vehicleNumber : ''),
      pickupPoint: pickupPoint || '',
      note: note || '',
      bookedAt: new Date().toLocaleString('en-IN'),
      status: 'Confirmed',
    });

    return res.status(201).json({
      success: true,
      message: 'Ride booked successfully.',
      booking,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Invalid booking data.';
      return res.status(400).json({ success: false, message: firstMessage });
    }
    console.error('Create ride booking error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error booking ride.',
    });
  }
};

/**
 * @desc    Get current user's ride booking history
 * @route   GET /api/rides/bookings/my
 * @access  Private
 */
const getMyRideBookings = async (req, res) => {
  try {
    const bookings = await RideBooking.find({ user: req.user.id }).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error('Get ride bookings error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching ride bookings.',
    });
  }
};

/**
 * @desc    Update a published ride listing (driver owner or ADMIN only)
 * @route   PUT /api/rides/:id
 * @access  Private
 */
const updateRide = async (req, res) => {
  try {
    const ride = await findRideByIdOrLegacy(req.params.id);
    if (!ride) {
      return res.status(404).json({ success: false, message: 'Ride not found.' });
    }

    if (req.user.role !== 'ADMIN' && ride.driverUser?.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only modify your own ride listings.',
      });
    }

    const allowedFields = [
      'vehicle',
      'vehicleNumber',
      'from',
      'to',
      'date',
      'time',
      'availableSeats',
      'totalSeats',
      'farePerSeat',
      'pooling',
      'route',
    ];
    allowedFields.forEach((field) => {
      if (req.body && req.body[field] !== undefined) {
        ride[field] = req.body[field];
      }
    });

    await ride.save();
    return res.status(200).json({
      success: true,
      message: 'Ride updated successfully.',
      ride,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('Update ride error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error updating ride.' });
  }
};

/**
 * @desc    Delete a published ride listing (driver owner or ADMIN only)
 * @route   DELETE /api/rides/:id
 * @access  Private
 */
const deleteRide = async (req, res) => {
  try {
    const ride = await findRideByIdOrLegacy(req.params.id);
    if (!ride) {
      return res.status(404).json({ success: false, message: 'Ride not found.' });
    }

    if (req.user.role !== 'ADMIN' && ride.driverUser?.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only delete your own ride listings.',
      });
    }

    await Ride.findByIdAndDelete(ride._id);
    return res.status(204).send();
  } catch (error) {
    console.error('Delete ride error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error deleting ride.' });
  }
};

/**
 * @desc    Cancel a ride booking (owner or ADMIN) and restore seat if linked to a Ride
 * @route   PUT /api/rides/bookings/:id/cancel
 * @access  Private
 */
const cancelRideBooking = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID format.' });
    }

    const booking = await RideBooking.findById(id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Ride booking not found.' });
    }

    if (req.user.role !== 'ADMIN' && booking.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only cancel your own ride bookings.',
      });
    }

    if (booking.status === 'Cancelled' || booking.status === 'Completed') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel a booking that is already ${booking.status}.`,
      });
    }

    booking.status = 'Cancelled';
    await booking.save();

    if (booking.ride) {
      const linkedRide = await Ride.findById(booking.ride);
      if (linkedRide && linkedRide.availableSeats < linkedRide.totalSeats) {
        linkedRide.availableSeats += 1;
        await linkedRide.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Ride booking cancelled successfully.',
      booking,
    });
  } catch (error) {
    console.error('Cancel ride booking error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error cancelling ride booking.' });
  }
};

module.exports = {
  getAllRides,
  getRideById,
  createRide,
  updateRide,
  deleteRide,
  createRideBooking,
  getMyRideBookings,
  cancelRideBooking,
};
