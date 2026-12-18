/**
 * Centralized Error & 404 Middleware
 *
 * Ensures unmatched routes and Mongoose/application errors return consistent
 * JSON responses with proper HTTP status codes instead of HTML error pages.
 */

/**
 * Handles requests to undefined API endpoints (404 Not Found).
 */
const notFound = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

/**
 * Global Express error-handling middleware (4 parameters).
 */
const errorHandler = (err, req, res, next) => {
  console.error('Unhandled error:', err.message);

  // Invalid MongoDB ObjectId format
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid resource ID format.',
    });
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    const firstMessage = Object.values(err.errors)[0]?.message || 'Validation failed.';
    return res.status(400).json({
      success: false,
      message: firstMessage,
    });
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: 'Duplicate value already exists.',
    });
  }

  const statusCode = err.statusCode || 500;
  return res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal server error.',
  });
};

module.exports = {
  notFound,
  errorHandler,
};
