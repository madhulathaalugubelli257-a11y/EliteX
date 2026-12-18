/**
 * EliteX Backend Entry Point
 *
 * Single integrated Express server running on port 5000,
 * backed by MongoDB Atlas and Mongoose using MVC architecture.
 */

const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const seedDatabase = require('./config/seedDatabase');
const loggerMiddleware = require('./middleware/loggerMiddleware');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const foodRoutes = require('./routes/foodRoutes');
const groceryRoutes = require('./routes/groceryRoutes');
const orderRoutes = require('./routes/orderRoutes');
const rideRoutes = require('./routes/rideRoutes');
const sosRoutes = require('./routes/sosRoutes');
const chatRoutes = require('./routes/chatRoutes');
const vendorRoutes = require('./routes/vendorRoutes');
const adminRoutes = require('./routes/adminRoutes');

// Load environment variables from .env
dotenv.config();

const app = express();

// Configure CORS for both local Vite development and deployed frontend origin(s)
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.length === 0) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (
        process.env.NODE_ENV !== 'production' &&
        /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(loggerMiddleware);

// Health check endpoint
app.get('/api/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';

  res.status(200).json({
    success: true,
    message: 'EliteX backend server is running',
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

// Mount EliteX API routes
app.use('/api/auth', authRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/groceries', groceryRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/rides', rideRoutes);
app.use('/api/sos', sosRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/admin', adminRoutes);

// 404 and centralized error handlers
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

/**
 * Connect to MongoDB Atlas, seed initial catalog/demo data if empty,
 * then start the Express server on port 5000.
 */
const startServer = async () => {
  try {
    await connectDB();
    await seedDatabase();

    app.listen(PORT, () => {
      console.log(`EliteX server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error(`Server failed to start: ${error.message}`);
    process.exit(1);
  }
};

startServer();
