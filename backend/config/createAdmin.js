/**
 * Protected Initial Admin Account Setup Script
 *
 * Creates an initial ADMIN user in MongoDB Atlas using environment variables:
 *   ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD
 *
 * Usage:
 *   cd EliteX/backend
 *   npm run create-admin
 */

const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./db');
const User = require('../models/User');

dotenv.config();

const createInitialAdmin = async () => {
  try {
    const name = process.env.ADMIN_NAME || 'EliteX Administrator';
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !password) {
      console.error('Please set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env before running this script.');
      process.exit(1);
    }

    if (password.length < 6) {
      console.error('ADMIN_PASSWORD must be at least 6 characters long.');
      process.exit(1);
    }

    await connectDB();

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing) {
      if (existing.role === 'ADMIN') {
        console.log(`Admin account already exists for ${normalizedEmail}. No changes made.`);
      } else {
        console.error(`An account with email ${normalizedEmail} already exists with role ${existing.role}.`);
        process.exit(1);
      }
    } else {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: 'ADMIN',
        college: 'EliteX Administration',
        avatar: '🛡️',
        isActive: true,
      });

      console.log(`Initial ADMIN account created for ${normalizedEmail}.`);
    }

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Failed to create initial admin:', error.message);
    process.exit(1);
  }
};

createInitialAdmin();
