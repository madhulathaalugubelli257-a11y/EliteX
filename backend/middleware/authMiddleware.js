/**
 * Authentication & Role-Based Authorization Middleware
 *
 * protect:
 * - Reads the Bearer JWT from the Authorization header
 * - Verifies signature and expiration with JWT_SECRET
 * - Confirms the user exists and is active in MongoDB
 * - Attaches safe user info ({ id, role, name, email, phone, college }) to req.user
 *
 * authorizeRoles:
 * - Restricts route access to users with an allowed EliteX role (STUDENT, VENDOR, ADMIN)
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Verifies the incoming JWT Bearer token before protected route handlers run.
 */
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    // Require "Authorization: Bearer <token>"
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. Missing or invalid Bearer token.',
      });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. Token not provided.',
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error('Auth middleware error: JWT_SECRET is not set in .env.');
      return res.status(500).json({
        success: false,
        message: 'Server authentication configuration error.',
      });
    }

    // Verify token signature and expiry
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Fetch current user from MongoDB to enforce account status and up-to-date role
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User belonging to this token no longer exists.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Please contact an administrator.',
      });
    }

    req.user = {
      id: user._id.toString(),
      role: user.role,
      name: user.name,
      email: user.email,
      phone: user.phone || '',
      college: user.college || '',
    };

    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token has expired. Please log in again.',
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token.',
    });
  }
};

/**
 * Restricts access to routes based on the authenticated user's role.
 * Must be placed after protect().
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access forbidden. Allowed roles: ${allowedRoles.join(', ')}.`,
      });
    }

    return next();
  };
};

module.exports = {
  protect,
  authorizeRoles,
};
