/**
 * Request Logger Middleware
 *
 * Logs incoming HTTP method, route path, and timestamp, then calls next()
 * to pass control to the next middleware or route handler.
 */

const loggerMiddleware = (req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.originalUrl}`);
  next();
};

module.exports = loggerMiddleware;
