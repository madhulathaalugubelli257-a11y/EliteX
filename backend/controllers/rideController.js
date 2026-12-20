/**
 * Ride & Ride Booking Controller (EliteRide)
 *
 * Handles searching/filtering campus ride listings, publishing rides,
 * creating ride bookings, and retrieving a user's ride booking history.
 */

const crypto = require('crypto');
const mongoose = require('mongoose');
const Ride = require('../models/Ride');
const RideBooking = require('../models/RideBooking');

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Generate a collision-resistant human-readable booking number (e.g. ELX-RIDE-20261218-A81F2).
 */
const generateBookingNumber = () => {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(5);
  let suffix = '';
  for (let i = 0; i < 5; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `ELX-RIDE-${datePart}-${suffix}`;
};

const createBookingWithUniqueNumber = async (bookingData, maxAttempts = 5) => {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await RideBooking.create({
        ...bookingData,
        bookingNumber: generateBookingNumber(),
      });
    } catch (error) {
      const isDup =
        error?.code === 11000 &&
        (error?.keyPattern?.bookingNumber || String(error?.message || '').includes('bookingNumber'));
      if (!isDup || attempt === maxAttempts) {
        throw error;
      }
    }
  }
};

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
  let reservedRideId = null;
  let reservedSeatsCount = 0;

  try {
    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Only student accounts can create ride bookings.',
      });
    }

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
      seatsBooked: rawSeatsBooked,
      travelDate,
      travelTime,
    } = req.body || {};

    const seatsBooked = rawSeatsBooked !== undefined ? Number(rawSeatsBooked) : 1;
    if (!Number.isInteger(seatsBooked) || seatsBooked < 1 || seatsBooked > 6) {
      return res.status(400).json({
        success: false,
        message: 'seatsBooked must be a whole number between 1 and 6.',
      });
    }

    let linkedRide = null;
    let verifiedFarePerSeat = Number(fare);
    let verifiedTotalFare = 0;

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

      // Atomically reserve the requested number of seats only when enough seats are available
      linkedRide = await Ride.findOneAndUpdate(
        { _id: targetRide._id, availableSeats: { $gte: seatsBooked } },
        { $inc: { availableSeats: -seatsBooked } },
        { new: true }
      );

      if (!linkedRide) {
        return res.status(400).json({
          success: false,
          message: `Insufficient seats available. Requested ${seatsBooked}, available: ${targetRide.availableSeats}.`,
        });
      }

      reservedRideId = linkedRide._id;
      reservedSeatsCount = seatsBooked;

      verifiedFarePerSeat = Number(linkedRide.farePerSeat);
      verifiedTotalFare = verifiedFarePerSeat * seatsBooked;
    } else {
      if (!pickupName || !destName || fare === undefined || !driverName) {
        return res.status(400).json({
          success: false,
          message: 'pickupName, destName, fare, and driverName are required.',
        });
      }
      if (Number.isNaN(verifiedFarePerSeat) || verifiedFarePerSeat < 0) {
        return res.status(400).json({
          success: false,
          message: 'Fare must be a valid non-negative number.',
        });
      }
      verifiedTotalFare = verifiedFarePerSeat * seatsBooked;
    }

    const now = new Date();
    const booking = await createBookingWithUniqueNumber({
      user: req.user.id,
      studentName: req.user.name,
      studentEmail: req.user.email,
      studentPhone: req.user.phone || '',
      ride: linkedRide ? linkedRide._id : null,
      driverUser: linkedRide?.driverUser || null,
      pickupName: linkedRide ? linkedRide.from : String(pickupName).trim(),
      destName: linkedRide ? linkedRide.to : String(destName).trim(),
      travelDate: linkedRide ? linkedRide.date : travelDate || now.toLocaleDateString('en-IN'),
      travelTime:
        linkedRide
          ? linkedRide.time
          : travelTime || now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      seatsBooked,
      farePerSeat: verifiedFarePerSeat,
      totalFare: verifiedTotalFare,
      fare: verifiedTotalFare,
      vehicleName: linkedRide ? linkedRide.vehicle : vehicleName || '',
      sharingLabel: sharingLabel || (seatsBooked > 1 ? `${seatsBooked} Seats` : 'Solo'),
      distance: linkedRide ? linkedRide.distance : distance ? String(distance) : '',
      eta: Number(eta) || 5,
      driverName: linkedRide ? linkedRide.driverName : String(driverName).trim(),
      driverAvatar: linkedRide ? linkedRide.driverAvatar : driverAvatar || '🧑‍🦱',
      driverRating: linkedRide ? linkedRide.driverRating : Number(driverRating) || 4.8,
      driverPlate: linkedRide ? linkedRide.vehicleNumber : driverPlate || '',
      pickupPoint: pickupPoint ? String(pickupPoint).trim() : '',
      note: note ? String(note).trim() : '',
      bookedAt: now.toLocaleString('en-IN'),
      status: 'Confirmed',
    });

    return res.status(201).json({
      success: true,
      message: 'Ride booked successfully.',
      booking,
    });
  } catch (error) {
    // Roll back reserved seats so failed transactions never leave inconsistent seat counts
    if (reservedRideId && reservedSeatsCount > 0) {
      await Ride.findByIdAndUpdate(reservedRideId, {
        $inc: { availableSeats: reservedSeatsCount },
      }).catch(() => {});
    }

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
    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Only student accounts can retrieve personal ride booking history.',
      });
    }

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
 * @desc    Get a single ride booking (passenger owner, ride driver, or ADMIN)
 * @route   GET /api/rides/bookings/:id
 * @access  Private
 */
const getRideBookingById = async (req, res) => {
  try {
    const { id } = req.params;
    const booking = mongoose.Types.ObjectId.isValid(id)
      ? await RideBooking.findById(id)
      : await RideBooking.findOne({ bookingNumber: id });

    if (!booking) {
      return res.status(404).json({ success: false, message: 'Ride booking not found.' });
    }

    const isOwner = booking.user.toString() === req.user.id;
    const isDriver = booking.driverUser && booking.driverUser.toString() === req.user.id;
    const isAdmin = req.user.role === 'ADMIN';

    if (!isOwner && !isDriver && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only view your own ride bookings.',
      });
    }

    return res.status(200).json({
      success: true,
      booking,
    });
  } catch (error) {
    console.error('Get ride booking by ID error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error fetching ride booking.' });
  }
};

/**
 * @desc    Get all bookings for a ride published by the logged-in driver (or ADMIN)
 * @route   GET /api/rides/:id/bookings
 * @access  Private (Ride driver owner or ADMIN)
 */
const getDriverRideBookings = async (req, res) => {
  try {
    const ride = await findRideByIdOrLegacy(req.params.id);
    if (!ride) {
      return res.status(404).json({ success: false, message: 'Ride not found.' });
    }

    if (req.user.role !== 'ADMIN' && ride.driverUser?.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Drivers can only view bookings for their own rides.',
      });
    }

    const bookings = await RideBooking.find({ ride: ride._id }).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    console.error('Get driver ride bookings error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error fetching ride bookings.' });
  }
};

/**
 * @desc    Allow a ride's driver (or ADMIN) to update booking status (Confirmed/Completed/Cancelled)
 * @route   PUT /api/rides/bookings/:id/status
 * @access  Private (Ride driver owner or ADMIN)
 */
const updateDriverBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID format.' });
    }

    if (!['Confirmed', 'Completed', 'Cancelled'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be Confirmed, Completed, or Cancelled.',
      });
    }

    const existing = await RideBooking.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Ride booking not found.' });
    }

    let isRideDriver = existing.driverUser && existing.driverUser.toString() === req.user.id;
    if (!isRideDriver && existing.ride) {
      const parentRide = await Ride.findById(existing.ride);
      if (parentRide && parentRide.driverUser?.toString() === req.user.id) {
        isRideDriver = true;
      }
    }

    if (req.user.role !== 'ADMIN' && !isRideDriver) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Drivers can only manage bookings associated with their own rides.',
      });
    }

    if (status === 'Cancelled') {
      const cancelled = await RideBooking.findOneAndUpdate(
        { _id: existing._id, status: { $nin: ['Cancelled', 'Completed'] } },
        { $set: { status: 'Cancelled' } },
        { new: true }
      );
      if (!cancelled) {
        return res.status(400).json({
          success: false,
          message: `Cannot cancel a booking that is already ${existing.status}.`,
        });
      }
      if (cancelled.ride) {
        const seatsToRestore = cancelled.seatsBooked || 1;
        await Ride.findByIdAndUpdate(cancelled.ride, {
          $inc: { availableSeats: seatsToRestore },
        });
      }
      return res.status(200).json({
        success: true,
        message: 'Ride booking cancelled and seats restored.',
        booking: cancelled,
      });
    }

    existing.status = status;
    await existing.save();
    return res.status(200).json({
      success: true,
      message: 'Ride booking status updated.',
      booking: existing,
    });
  } catch (error) {
    console.error('Update driver booking status error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error updating booking status.' });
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

    // Atomically transition status from Confirmed -> Cancelled so seats are restored strictly once
    const cancelledBooking = await RideBooking.findOneAndUpdate(
      { _id: booking._id, status: { $nin: ['Cancelled', 'Completed'] } },
      { $set: { status: 'Cancelled' } },
      { new: true }
    );

    if (!cancelledBooking) {
      return res.status(400).json({
        success: false,
        message: 'Booking is already cancelled or completed.',
      });
    }

    if (cancelledBooking.ride) {
      const seatsToRestore = cancelledBooking.seatsBooked || 1;
      await Ride.findByIdAndUpdate(cancelledBooking.ride, {
        $inc: { availableSeats: seatsToRestore },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Ride booking cancelled successfully.',
      booking: cancelledBooking,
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
  getRideBookingById,
  getDriverRideBookings,
  updateDriverBookingStatus,
  cancelRideBooking,
};
