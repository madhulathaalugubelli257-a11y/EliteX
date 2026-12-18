/**
 * Database Configuration (MongoDB Atlas via Mongoose)
 *
 * Keeps database connection logic separate from the Express server setup.
 */

const dns = require('dns');
const mongoose = require('mongoose');

/**
 * Connects to MongoDB Atlas using the MONGO_URI environment variable.
 * Throws an error if MONGO_URI is missing or the connection fails,
 * preventing the Express server from starting without a database.
 */
const connectDB = async () => {
  try {
    // Read the connection string from environment variables (never hardcode credentials)
    const mongoUri = process.env.MONGO_URI;

    if (!mongoUri) {
      throw new Error('MONGO_URI is not defined in environment variables (.env).');
    }

    // On some Windows networks, Node.js's default DNS resolver fails to look up
    // MongoDB Atlas SRV records (ECONNREFUSED). Apply public DNS on Windows or when requested.
    if (process.platform === 'win32' || process.env.FORCE_PUBLIC_DNS === 'true') {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    }

    // Establish connection to MongoDB Atlas
    const connection = await mongoose.connect(mongoUri);

    console.log(`MongoDB connected successfully: ${connection.connection.host}`);
    return connection;
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    throw error;
  }
};

module.exports = connectDB;
