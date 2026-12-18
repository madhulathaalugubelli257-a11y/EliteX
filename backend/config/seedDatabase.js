/**
 * EliteX Database Seeder
 *
 * Runs once when the server connects to MongoDB Atlas.
 * Populates empty FoodItem, GroceryItem, Ride, and demo User collections
 * from the existing EliteX catalog data so the frontend works immediately
 * with real MongoDB records without altering the UI.
 */

const path = require('path');
const { pathToFileURL } = require('url');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const FoodItem = require('../models/FoodItem');
const GroceryItem = require('../models/GroceryItem');
const Ride = require('../models/Ride');

const importFrontendModule = async (relativePath) => {
  const fullPath = path.join(__dirname, '..', '..', 'src', 'data', relativePath);
  return import(pathToFileURL(fullPath).href);
};

const seedDatabase = async () => {
  try {
    // 1. Seed initial demo users (only if missing by email)
    const demoUsers = [
      {
        name: 'Demo User',
        email: 'demo@elitex.app',
        password: 'demo123',
        role: 'STUDENT',
        college: 'EliteX Test College',
        phone: '+91 00000 00000',
        avatar: '🎓',
        year: '1st Year',
        branch: 'Demo',
      },
      {
        name: 'Aarav Sharma',
        email: 'aarav@campus.edu',
        password: 'student123',
        role: 'STUDENT',
        college: 'RNS Institute of Technology',
        phone: '+91 98765 43210',
        avatar: '🧑‍💻',
        year: '3rd Year',
        branch: 'Computer Science',
      },
      {
        name: 'Priya Patel',
        email: 'priya@campus.edu',
        password: 'priya2024',
        role: 'STUDENT',
        college: 'Dayananda Sagar College',
        phone: '+91 87654 32109',
        avatar: '👩‍🎓',
        year: '2nd Year',
        branch: 'Electronics',
      },
      {
        name: 'Spice Hub Vendor',
        email: 'vendor@elitex.app',
        password: 'vendor123',
        role: 'VENDOR',
        college: 'Campus Vendor Partner',
        phone: '+91 90000 11111',
        avatar: '👨‍🍳',
      },
      {
        name: 'EliteX Admin',
        email: 'admin@elitex.app',
        password: 'admin123',
        role: 'ADMIN',
        college: 'EliteX Administration',
        phone: '+91 90000 22222',
        avatar: '🛡️',
      },
    ];

    for (const demo of demoUsers) {
      const exists = await User.findOne({ email: demo.email });
      if (!exists) {
        const hashedPassword = await bcrypt.hash(demo.password, 10);
        await User.create({
          ...demo,
          password: hashedPassword,
        });
      }
    }

    // 2. Seed FoodItems from EliteX/src/data/foodData.js if collection is empty
    const foodCount = await FoodItem.countDocuments();
    if (foodCount === 0) {
      const { foodItems } = await importFrontendModule('foodData.js');
      const docs = foodItems.map((item) => ({
        legacyId: item.id,
        name: item.name,
        category: item.category,
        subCategory: item.subCategory || '',
        type: item.type === 'nonveg' ? 'nonveg' : 'veg',
        price: Number(item.price),
        rating: Number(item.rating) || 4.5,
        deliveryTime: item.deliveryTime || '25 mins',
        restaurant: item.restaurant || 'Campus Kitchen',
        image: item.image || '',
        description: item.description || '',
        isPopular: Boolean(item.isPopular),
        isRecommended: Boolean(item.isRecommended),
        isAvailable: true,
      }));
      await FoodItem.insertMany(docs);
      console.log(`Seeded ${docs.length} food items into MongoDB.`);
    }

    // 3. Seed GroceryItems from EliteX/src/data/groceryData.js if collection is empty
    const groceryCount = await GroceryItem.countDocuments();
    if (groceryCount === 0) {
      const { groceryItems } = await importFrontendModule('groceryData.js');
      const docs = groceryItems.map((item) => ({
        legacyId: String(item.id),
        name: item.name,
        category: item.category,
        price: Number(item.price),
        mrp: Number(item.mrp) || Number(item.price),
        unit: item.unit || '1 unit',
        image: item.image || '',
        inStock: item.inStock !== false,
        bulkSaving: Number(item.bulkSaving) || 0,
        pooledOrders: Number(item.pooledOrders) || 0,
        rating: Number(item.rating) || 4.0,
        stock: Number(item.stock) || 50,
        description: item.description || '',
        brand: item.brand || 'EliteMart Choice',
        discount: Number(item.discount) || 0,
        deliveryTime: item.deliveryTime || '15-30 mins',
      }));
      await GroceryItem.insertMany(docs);
      console.log(`Seeded ${docs.length} grocery items into MongoDB.`);
    }

    // 4. Seed Rides from EliteX/src/data/rideData.js if collection is empty
    const rideCount = await Ride.countDocuments();
    if (rideCount === 0) {
      const { rides } = await importFrontendModule('rideData.js');
      const docs = rides.map((ride) => ({
        legacyId: String(ride.id),
        driverName: ride.driverName,
        driverAvatar: ride.driverAvatar || '🧑‍🦱',
        driverRating: Number(ride.driverRating) || 4.8,
        driverTrips: Number(ride.driverTrips) || 1,
        vehicle: ride.vehicle,
        vehicleNumber: ride.vehicleNumber,
        from: ride.from,
        to: ride.to,
        date: ride.date,
        time: ride.time,
        availableSeats: Number(ride.availableSeats),
        totalSeats: Number(ride.totalSeats),
        farePerSeat: Number(ride.farePerSeat),
        distance: ride.distance || '',
        duration: ride.duration || '',
        pooling: Boolean(ride.pooling),
        isVerified: Boolean(ride.isVerified),
        tags: Array.isArray(ride.tags) ? ride.tags : [],
        route: ride.route || 'Inter-Campus',
      }));
      await Ride.insertMany(docs);
      console.log(`Seeded ${docs.length} rides into MongoDB.`);
    }
  } catch (error) {
    console.error('Database seeding error:', error.message);
  }
};

module.exports = seedDatabase;
