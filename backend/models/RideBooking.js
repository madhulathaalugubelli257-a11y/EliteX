/**
 * RideBooking Model (MongoDB / Mongoose)
 *
 * Persists student ride bookings from both the CampusRide step flow
 * and the RideBooking listing detail page.
 */

const mongoose = require('mongoose');

const rideBookingSchema = new mongoose.Schema(
  {
    bookingNumber: {
      type: String,
      required: true,
      unique: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      default: null,
    },

    pickupName: {
      type: String,
      required: [true, 'Pickup location is required'],
      trim: true,
    },

    destName: {
      type: String,
      required: [true, 'Destination is required'],
      trim: true,
    },

    vehicleName: {
      type: String,
      default: '',
    },

    sharingLabel: {
      type: String,
      default: 'Solo',
    },

    fare: {
      type: Number,
      required: true,
      min: 0,
    },

    distance: {
      type: String,
      default: '',
    },

    eta: {
      type: Number,
      default: 5,
    },

    driverName: {
      type: String,
      required: [true, 'Driver name is required'],
      trim: true,
    },

    driverAvatar: {
      type: String,
      default: '🧑‍🦱',
    },

    driverRating: {
      type: Number,
      default: 4.8,
    },

    driverPlate: {
      type: String,
      default: '',
    },

    pickupPoint: {
      type: String,
      default: '',
    },

    note: {
      type: String,
      default: '',
    },

    bookedAt: {
      type: String,
      default: () => new Date().toLocaleString('en-IN'),
    },

    status: {
      type: String,
      enum: ['Confirmed', 'Completed', 'Cancelled'],
      default: 'Confirmed',
    },
  },
  {
    timestamps: true,
  }
);

const RideBooking = mongoose.model('RideBooking', rideBookingSchema);

module.exports = RideBooking;
