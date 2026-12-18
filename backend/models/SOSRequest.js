/**
 * SOSRequest Model (MongoDB / Mongoose)
 *
 * Persists campus emergency SOS requests submitted through EliteRide,
 * linked to the authenticated User with a customer snapshot.
 * Note: This logs campus SOS records in MongoDB (does not dispatch live external emergency services).
 */

const mongoose = require('mongoose');

const sosRequestSchema = new mongoose.Schema(
  {
    requestNumber: {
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

    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    customerName: {
      type: String,
      trim: true,
      default: '',
    },

    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },

    customerPhone: {
      type: String,
      trim: true,
      default: '',
    },

    location: {
      type: String,
      required: [true, 'Emergency location is required'],
      trim: true,
    },

    emergencyType: {
      type: String,
      required: [true, 'Emergency type is required'],
      trim: true,
    },

    hospitalName: {
      type: String,
      required: [true, 'Hospital selection is required'],
      trim: true,
    },

    hospitalContact: {
      type: String,
      trim: true,
      default: '',
    },

    eta: {
      type: String,
      trim: true,
      default: '10',
    },

    driverName: {
      type: String,
      trim: true,
      default: 'Campus Medical Desk',
    },

    driverPlate: {
      type: String,
      trim: true,
      default: 'CAMPUS-SOS-01',
    },

    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes cannot exceed 300 characters'],
      default: '',
    },

    status: {
      type: String,
      enum: ['Active', 'Dispatched', 'Resolved', 'Cancelled'],
      default: 'Active',
    },

    adminNote: {
      type: String,
      trim: true,
      maxlength: [300, 'Admin note cannot exceed 300 characters'],
      default: '',
    },

    resolvedAt: {
      type: Date,
      default: null,
    },

    date: {
      type: String,
      default: () => new Date().toLocaleString('en-IN'),
    },
  },
  {
    timestamps: true,
  }
);

const SOSRequest = mongoose.model('SOSRequest', sosRequestSchema);

module.exports = SOSRequest;
