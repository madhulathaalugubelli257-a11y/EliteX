/**
 * User Model (MongoDB / Mongoose)
 *
 * Defines the schema and validation rules for all EliteX accounts:
 * STUDENT, VENDOR, and ADMIN.
 */

const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters long'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },

    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters long'],
      // Exclude password hash from default queries so it is never leaked
      select: false,
    },

    role: {
      type: String,
      enum: {
        values: ['STUDENT', 'VENDOR', 'ADMIN'],
        message: 'Role must be STUDENT, VENDOR, or ADMIN',
      },
      default: 'STUDENT',
    },

    phone: {
      type: String,
      trim: true,
      default: '',
      match: [/^[0-9+\-\s()]{7,20}$|^$/, 'Please provide a valid phone number'],
    },

    college: {
      type: String,
      trim: true,
      default: '',
    },

    branch: {
      type: String,
      trim: true,
      default: '',
    },

    year: {
      type: String,
      trim: true,
      default: '',
    },

    avatar: {
      type: String,
      trim: true,
      default: '👤',
    },

    profileImage: {
      type: String,
      trim: true,
      default: '',
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model('User', userSchema);

module.exports = User;
