/**
 * Ride Model (MongoDB / Mongoose)
 *
 * Represents campus peer-to-peer ride listings in EliteRide.
 */

const mongoose = require('mongoose');

const rideSchema = new mongoose.Schema(
  {
    legacyId: {
      type: String,
      index: true,
      default: null,
    },

    driverUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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
      min: 0,
      max: 5,
    },

    driverTrips: {
      type: Number,
      default: 1,
      min: 0,
    },

    vehicle: {
      type: String,
      required: [true, 'Vehicle model is required'],
      trim: true,
    },

    vehicleNumber: {
      type: String,
      required: [true, 'Vehicle number is required'],
      trim: true,
    },

    from: {
      type: String,
      required: [true, 'Origin is required'],
      trim: true,
    },

    to: {
      type: String,
      required: [true, 'Destination is required'],
      trim: true,
    },

    date: {
      type: String,
      required: [true, 'Ride date is required'],
    },

    time: {
      type: String,
      required: [true, 'Ride time is required'],
    },

    availableSeats: {
      type: Number,
      required: true,
      min: 0,
    },

    totalSeats: {
      type: Number,
      required: true,
      min: 1,
    },

    farePerSeat: {
      type: Number,
      required: true,
      min: 0,
    },

    distance: {
      type: String,
      default: '',
    },

    duration: {
      type: String,
      default: '',
    },

    pooling: {
      type: Boolean,
      default: false,
    },

    isVerified: {
      type: Boolean,
      default: true,
    },

    tags: {
      type: [String],
      default: [],
    },

    route: {
      type: String,
      default: 'Inter-Campus',
    },
  },
  {
    timestamps: true,
  }
);

const Ride = mongoose.model('Ride', rideSchema);

module.exports = Ride;
