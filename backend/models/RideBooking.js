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

    // Authenticated student snapshot captured from req.user
    studentName: {
      type: String,
      trim: true,
      default: '',
    },

    studentEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },

    studentPhone: {
      type: String,
      trim: true,
      default: '',
    },

    ride: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      default: null,
      index: true,
    },

    driverUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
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

    travelDate: {
      type: String,
      trim: true,
      default: '',
    },

    travelTime: {
      type: String,
      trim: true,
      default: '',
    },

    seatsBooked: {
      type: Number,
      default: 1,
      min: [1, 'At least 1 seat must be booked'],
    },

    farePerSeat: {
      type: Number,
      default: 0,
      min: [0, 'Fare per seat cannot be negative'],
    },

    totalFare: {
      type: Number,
      default: 0,
      min: [0, 'Total fare cannot be negative'],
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
