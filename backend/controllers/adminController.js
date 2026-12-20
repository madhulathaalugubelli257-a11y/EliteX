/**
 * Admin Controller
 *
 * Handles:
 * - Admin-only login (POST /api/admin/login)
 * - Dashboard summary & stats (GET /api/admin/dashboard, GET /api/admin/stats)
 * - User management (list, inspect details + orders, activate/deactivate/change role)
 * - Food & Grocery management views (reusing FoodItem & GroceryItem models)
 * - Order management (list, inspect, update status)
 * - Ratings & reviews management + moderation audit trail
 * - Ride & ride booking management
 * - MongoDB aggregation analytics
 * - Admin profile & secure password change
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const User = require('../models/User');
const FoodItem = require('../models/FoodItem');
const GroceryItem = require('../models/GroceryItem');
const Order = require('../models/Order');
const Ride = require('../models/Ride');
const RideBooking = require('../models/RideBooking');
const SOSRequest = require('../models/SOSRequest');

/**
 * Helper to escape regex special characters in search strings.
 */
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Helper to format user safely without password.
 */
const formatSafeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  college: user.college,
  branch: user.branch,
  year: user.year,
  avatar: user.avatar,
  isActive: user.isActive,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

/**
 * @desc    Authenticate an ADMIN user (separate from student login)
 * @route   POST /api/admin/login
 * @access  Public (only succeeds if role === 'ADMIN')
 */
const adminLogin = async (req, res) => {
  try {
    const { email, password, rememberMe } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'This administrator account has been deactivated.',
      });
    }

    const isPasswordValid = await bcrypt.compare(String(password), user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // Strictly verify ADMIN role on the backend
    if (user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Administrator privileges are required to enter the Admin Portal.',
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error('Admin login error: JWT_SECRET is not set.');
      return res.status(500).json({
        success: false,
        message: 'Server authentication configuration error.',
      });
    }

    const expiresIn = rememberMe ? '30d' : process.env.JWT_EXPIRES_IN || '7d';
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn }
    );

    return res.status(200).json({
      success: true,
      message: 'Admin login successful.',
      token,
      user: formatSafeUser(user),
    });
  } catch (error) {
    console.error('Admin login error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error during admin login.',
    });
  }
};

/**
 * @desc    Get all 11 real MongoDB dashboard metrics, recent activity, and alerts
 * @route   GET /api/admin/dashboard
 * @access  Private (ADMIN)
 */
const getDashboardData = async (req, res) => {
  try {
    const [
      totalUsers,
      totalStudents,
      totalVendors,
      totalAdmins,
      totalFoodOrders,
      totalGroceryOrders,
      totalFoodProducts,
      totalGroceryProducts,
      totalPublishedRides,
      totalRideBookings,
      revenueAgg,
      ratingAgg,
      lowStockItems,
      pendingOrdersCount,
      flaggedRatingsCount,
      recentOrders,
      recentUsers,
      orderStatusAgg,
      totalSosRequests,
      activeSosCount,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'STUDENT' }),
      User.countDocuments({ role: 'VENDOR' }),
      User.countDocuments({ role: 'ADMIN' }),
      Order.countDocuments({ type: 'food' }),
      Order.countDocuments({ type: 'grocery' }),
      FoodItem.countDocuments(),
      GroceryItem.countDocuments(),
      Ride.countDocuments(),
      RideBooking.countDocuments(),
      Order.aggregate([
        { $match: { status: { $ne: 'Cancelled' } } },
        { $group: { _id: null, totalRevenue: { $sum: '$total' } } },
      ]),
      Order.aggregate([
        { $match: { rating: { $ne: null } } },
        {
          $group: {
            _id: null,
            averageRating: { $avg: '$rating' },
            totalRatings: { $sum: 1 },
          },
        },
      ]),
      GroceryItem.find({ stock: { $lte: 15 } })
        .sort({ stock: 1 })
        .limit(5)
        .select('name category stock inStock'),
      Order.countDocuments({ status: { $in: ['Confirmed', 'Preparing'] } }),
      Order.countDocuments({ rating: { $ne: null }, ratingStatus: 'flagged' }),
      Order.find()
        .populate('user', 'name email')
        .sort({ createdAt: -1 })
        .limit(6),
      User.find().sort({ createdAt: -1 }).limit(5),
      Order.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      SOSRequest.countDocuments(),
      SOSRequest.countDocuments({ status: { $in: ['Active', 'Dispatched'] } }),
    ]);

    const totalRevenue = revenueAgg[0]?.totalRevenue || 0;
    const averageOrderRating = ratingAgg[0]?.averageRating
      ? Number(ratingAgg[0].averageRating.toFixed(2))
      : 0;
    const totalRatings = ratingAgg[0]?.totalRatings || 0;

    return res.status(200).json({
      success: true,
      summary: {
        totalUsers,
        totalStudents,
        totalVendors,
        totalAdmins,
        totalFoodOrders,
        totalGroceryOrders,
        totalRevenue,
        totalFoodProducts,
        totalGroceryProducts,
        totalPublishedRides,
        totalRideBookings,
        averageOrderRating,
        totalRatings,
        totalSosRequests,
        activeSosCount,
      },
      notifications: {
        pendingOrdersCount,
        lowStockCount: lowStockItems.length,
        flaggedRatingsCount,
        activeSosCount,
        lowStockItems,
      },
      orderStatusDistribution: orderStatusAgg.map((entry) => ({
        status: entry._id || 'Unknown',
        count: entry.count,
      })),
      recentOrders,
      recentUsers: recentUsers.map(formatSafeUser),
    });
  } catch (error) {
    console.error('Admin dashboard error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error loading admin dashboard.',
    });
  }
};

/**
 * @desc    Legacy/compact platform stats endpoint
 * @route   GET /api/admin/stats
 * @access  Private (ADMIN)
 */
const getPlatformStats = async (req, res) => {
  try {
    const [
      totalUsers,
      studentsCount,
      vendorsCount,
      adminsCount,
      foodItemsCount,
      groceryItemsCount,
      ordersCount,
      ridesCount,
      rideBookingsCount,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'STUDENT' }),
      User.countDocuments({ role: 'VENDOR' }),
      User.countDocuments({ role: 'ADMIN' }),
      FoodItem.countDocuments(),
      GroceryItem.countDocuments(),
      Order.countDocuments(),
      Ride.countDocuments(),
      RideBooking.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        users: {
          total: totalUsers,
          students: studentsCount,
          vendors: vendorsCount,
          admins: adminsCount,
        },
        catalog: {
          foodItems: foodItemsCount,
          groceryItems: groceryItemsCount,
          rides: ridesCount,
        },
        activity: {
          orders: ordersCount,
          rideBookings: rideBookingsCount,
        },
      },
    });
  } catch (error) {
    console.error('Admin stats error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching platform statistics.',
    });
  }
};

/**
 * @desc    List users with search (name/email), role & status filtering, and pagination
 * @route   GET /api/admin/users
 * @access  Private (ADMIN)
 */
const getAllUsers = async (req, res) => {
  try {
    const { search, role, isActive, page: pageQuery, limit: limitQuery } = req.query;
    const filter = {};

    if (role && ['STUDENT', 'VENDOR', 'ADMIN'].includes(role)) {
      filter.role = role;
    }

    if (isActive === 'true') filter.isActive = true;
    if (isActive === 'false') filter.isActive = false;

    if (search && String(search).trim() !== '') {
      const pattern = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      filter.$or = [{ name: pattern }, { email: pattern }];
    }

    const page = Math.max(1, parseInt(pageQuery, 10) || 1);
    const limit = Math.max(1, parseInt(limitQuery, 10) || 50);
    const skip = (page - 1) * limit;

    const users = await User.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments(filter);

    // Attach order counts per user using aggregation
    const userIds = users.map((u) => u._id);
    const orderCountsAgg = await Order.aggregate([
      { $match: { user: { $in: userIds } } },
      { $group: { _id: '$user', count: { $sum: 1 }, totalSpent: { $sum: '$total' } } },
    ]);

    const orderStatsMap = {};
    orderCountsAgg.forEach((row) => {
      orderStatsMap[row._id.toString()] = {
        orderCount: row.count,
        totalSpent: row.totalSpent,
      };
    });

    const formattedUsers = users.map((u) => ({
      ...formatSafeUser(u),
      orderCount: orderStatsMap[u._id.toString()]?.orderCount || 0,
      totalSpent: orderStatsMap[u._id.toString()]?.totalSpent || 0,
    }));

    return res.status(200).json({
      success: true,
      count: formattedUsers.length,
      total,
      page,
      limit,
      users: formattedUsers,
    });
  } catch (error) {
    console.error('Admin get users error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching users.',
    });
  }
};

/**
 * @desc    Get single user details along with their order history and ride bookings
 * @route   GET /api/admin/users/:id
 * @access  Private (ADMIN)
 */
const getUserDetails = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const [orders, rideBookings] = await Promise.all([
      Order.find({ user: id }).sort({ createdAt: -1 }),
      RideBooking.find({ user: id }).sort({ createdAt: -1 }),
    ]);

    return res.status(200).json({
      success: true,
      user: formatSafeUser(user),
      orders,
      rideBookings,
    });
  } catch (error) {
    console.error('Admin get user details error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching user details.',
    });
  }
};

/**
 * @desc    Activate/deactivate a user account or update role (self-change prevented)
 * @route   PUT /api/admin/users/:id/status
 * @access  Private (ADMIN)
 */
const updateUserRoleOrStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, isActive } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    // Security: Prevent admin from accidentally changing their own role or deactivating themselves
    if (id === req.user.id) {
      if (role !== undefined && role !== req.user.role) {
        return res.status(400).json({
          success: false,
          message: 'You cannot change your own administrator role.',
        });
      }
      if (isActive === false) {
        return res.status(400).json({
          success: false,
          message: 'You cannot deactivate your own active administrator account.',
        });
      }
    }

    const updates = {};
    if (role !== undefined) {
      if (!['STUDENT', 'VENDOR', 'ADMIN'].includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Role must be STUDENT, VENDOR, or ADMIN.',
        });
      }
      updates.role = role;
    }

    if (isActive !== undefined) {
      updates.isActive = Boolean(isActive);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Provide role or isActive to update.',
      });
    }

    const user = await User.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'User updated successfully.',
      user: formatSafeUser(user),
    });
  } catch (error) {
    console.error('Admin update user error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error updating user.',
    });
  }
};

/**
 * @desc    Delete a non-admin user account (prevents self-delete or deleting admins)
 * @route   DELETE /api/admin/users/:id
 * @access  Private (ADMIN)
 */
const deleteUserByAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID format.' });
    }

    if (id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own administrator account.',
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.role === 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Administrator accounts cannot be deleted through this endpoint.',
      });
    }

    await User.findByIdAndDelete(id);
    return res.status(200).json({
      success: true,
      message: 'User deleted successfully.',
    });
  } catch (error) {
    console.error('Admin delete user error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error deleting user.',
    });
  }
};

/**
 * @desc    Admin Food catalog listing (includes unavailable items)
 * @route   GET /api/admin/foods
 * @access  Private (ADMIN)
 */
const getAdminFoods = async (req, res) => {
  try {
    const { search, category, type, isAvailable, sortBy, page: pageQuery, limit: limitQuery } = req.query;
    const filter = {};

    if (category && category !== 'All') filter.category = category;
    if (type === 'veg' || type === 'nonveg') filter.type = type;
    if (isAvailable === 'true') filter.isAvailable = true;
    if (isAvailable === 'false') filter.isAvailable = false;

    if (search && String(search).trim() !== '') {
      const pattern = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      filter.$or = [{ name: pattern }, { restaurant: pattern }, { category: pattern }];
    }

    const sortObj = {};
    if (sortBy === 'price-asc') sortObj.price = 1;
    else if (sortBy === 'price-desc') sortObj.price = -1;
    else if (sortBy === 'rating') sortObj.rating = -1;
    else sortObj.createdAt = -1;

    const page = Math.max(1, parseInt(pageQuery, 10) || 1);
    const limit = Math.max(1, parseInt(limitQuery, 10) || 100);
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      FoodItem.find(filter).sort(sortObj).skip(skip).limit(limit),
      FoodItem.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: items.length,
      total,
      page,
      limit,
      items,
    });
  } catch (error) {
    console.error('Admin get foods error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error fetching food items.' });
  }
};

/**
 * @desc    Admin Grocery catalog listing (supports lowStock filter)
 * @route   GET /api/admin/groceries
 * @access  Private (ADMIN)
 */
const getAdminGroceries = async (req, res) => {
  try {
    const { search, category, inStock, lowStock, sortBy, page: pageQuery, limit: limitQuery } = req.query;
    const filter = {};

    if (category && category !== 'All') filter.category = category;
    if (inStock === 'true') filter.inStock = true;
    if (inStock === 'false') filter.inStock = false;
    if (lowStock === 'true') filter.stock = { $lte: 15 };

    if (search && String(search).trim() !== '') {
      const pattern = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      filter.$or = [{ name: pattern }, { brand: pattern }, { category: pattern }];
    }

    const sortObj = {};
    if (sortBy === 'price-asc') sortObj.price = 1;
    else if (sortBy === 'price-desc') sortObj.price = -1;
    else if (sortBy === 'stock-asc') sortObj.stock = 1;
    else sortObj.createdAt = -1;

    const page = Math.max(1, parseInt(pageQuery, 10) || 1);
    const limit = Math.max(1, parseInt(limitQuery, 10) || 100);
    const skip = (page - 1) * limit;

    const [items, total, lowStockCount] = await Promise.all([
      GroceryItem.find(filter).sort(sortObj).skip(skip).limit(limit),
      GroceryItem.countDocuments(filter),
      GroceryItem.countDocuments({ stock: { $lte: 15 } }),
    ]);

    return res.status(200).json({
      success: true,
      count: items.length,
      total,
      lowStockCount,
      page,
      limit,
      items,
    });
  } catch (error) {
    console.error('Admin get groceries error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error fetching groceries.' });
  }
};

/**
 * @desc    List all orders with customer info, search, and filters
 * @route   GET /api/admin/orders
 * @access  Private (ADMIN)
 */
const getAdminOrders = async (req, res) => {
  try {
    const { search, type, status, page: pageQuery, limit: limitQuery } = req.query;
    const filter = {};

    if (type && ['food', 'grocery'].includes(type)) {
      filter.type = type;
    }

    if (status && ['Confirmed', 'Preparing', 'Delivered', 'Cancelled'].includes(status)) {
      filter.status = status;
    }

    if (search && String(search).trim() !== '') {
      const trimmed = String(search).trim();
      const escaped = escapeRegex(trimmed);
      const pattern = { $regex: escaped, $options: 'i' };

      const matchingUsers = await User.find({
        $or: [{ name: pattern }, { email: pattern }],
      }).select('_id');

      filter.$or = [
        ...(mongoose.Types.ObjectId.isValid(trimmed) ? [{ _id: trimmed }] : []),
        { orderNumber: pattern },
        { 'items.name': pattern },
        { customerName: pattern },
        { customerEmail: pattern },
        { customerPhone: pattern },
        { customerCollege: pattern },
        ...(matchingUsers.length > 0 ? [{ user: { $in: matchingUsers.map((u) => u._id) } }] : []),
      ];
    }

    const page = Math.max(1, parseInt(pageQuery, 10) || 1);
    const limit = Math.max(1, parseInt(limitQuery, 10) || 50);
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('user', 'name email phone college')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Order.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      count: orders.length,
      total,
      page,
      limit,
      orders,
    });
  } catch (error) {
    console.error('Admin get orders error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error fetching orders.' });
  }
};

/**
 * @desc    Update order status from Admin Portal
 * @route   PUT /api/admin/orders/:id/status
 * @access  Private (ADMIN)
 */
const updateAdminOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    const allowedStatuses = ['Confirmed', 'Preparing', 'Delivered', 'Cancelled'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${allowedStatuses.join(', ')}.`,
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID format.' });
    }

    const order = await Order.findByIdAndUpdate(
      id,
      { status },
      { new: true, runValidators: true }
    ).populate('user', 'name email phone college');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Order status updated successfully.',
      order,
    });
  } catch (error) {
    console.error('Admin update order status error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error updating order status.' });
  }
};

/**
 * @desc    List all submitted order ratings & reviews with reviewer & order details
 * @route   GET /api/admin/ratings
 * @access  Private (ADMIN)
 */
const getAdminRatings = async (req, res) => {
  try {
    const { rating, ratingStatus, search } = req.query;
    const filter = { rating: { $ne: null } };

    if (rating !== undefined && rating !== '' && rating !== 'All') {
      const starNum = Number(rating);
      if (Number.isInteger(starNum) && starNum >= 1 && starNum <= 5) {
        filter.rating = starNum;
      }
    }

    if (ratingStatus && ['visible', 'flagged', 'hidden'].includes(ratingStatus)) {
      filter.ratingStatus = ratingStatus;
    }

    if (search && String(search).trim() !== '') {
      const pattern = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      const matchingUsers = await User.find({
        $or: [{ name: pattern }, { email: pattern }],
      }).select('_id');

      filter.$or = [
        { orderNumber: pattern },
        { review: pattern },
        { 'items.name': pattern },
        ...(matchingUsers.length > 0 ? [{ user: { $in: matchingUsers.map((u) => u._id) } }] : []),
      ];
    }

    const ratedOrders = await Order.find(filter)
      .populate('user', 'name email college')
      .populate('moderatedBy', 'name email')
      .sort({ ratedAt: -1, updatedAt: -1 });

    const ratings = ratedOrders.map((order) => ({
      orderId: order._id,
      orderNumber: order.orderNumber,
      orderType: order.type,
      orderTotal: order.total,
      orderStatus: order.status,
      orderDate: order.date,
      items: order.items,
      rating: order.rating,
      review: order.review,
      ratedAt: order.ratedAt || order.updatedAt,
      ratingStatus: order.ratingStatus || 'visible',
      moderationNote: order.moderationNote || '',
      moderatedAt: order.moderatedAt,
      moderatedBy: order.moderatedBy,
      reviewer: order.user
        ? {
            id: order.user._id,
            name: order.user.name,
            email: order.user.email,
            college: order.user.college,
          }
        : { name: 'Unknown User', email: '' },
    }));

    return res.status(200).json({
      success: true,
      count: ratings.length,
      ratings,
    });
  } catch (error) {
    console.error('Admin get ratings error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error fetching ratings.' });
  }
};

/**
 * @desc    Moderate an order rating/review (preserves original review + audit trail)
 * @route   PUT /api/admin/ratings/:id/moderate
 * @access  Private (ADMIN)
 */
const moderateRating = async (req, res) => {
  try {
    const { id } = req.params;
    const { ratingStatus, moderationNote = '' } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID format.' });
    }

    if (!['visible', 'flagged', 'hidden'].includes(ratingStatus)) {
      return res.status(400).json({
        success: false,
        message: 'ratingStatus must be visible, flagged, or hidden.',
      });
    }

    const order = await Order.findById(id);
    if (!order || order.rating === null || order.rating === undefined) {
      return res.status(404).json({
        success: false,
        message: 'Rated order not found.',
      });
    }

    order.ratingStatus = ratingStatus;
    order.moderationNote = String(moderationNote || '').trim();
    order.moderatedAt = new Date();
    order.moderatedBy = req.user.id;
    await order.save();

    return res.status(200).json({
      success: true,
      message: `Review marked as "${ratingStatus}".`,
      order,
    });
  } catch (error) {
    console.error('Admin moderate rating error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error moderating rating.' });
  }
};

/**
 * @desc    List published rides and ride bookings for Admin Ride Management
 * @route   GET /api/admin/rides
 * @access  Private (ADMIN)
 */
const getAdminRides = async (req, res) => {
  try {
    const { search, route, pooling, isVerified } = req.query;
    const rideFilter = {};
    const bookingFilter = {};

    if (route && route !== 'All') rideFilter.route = route;
    if (pooling === 'true') rideFilter.pooling = true;
    if (isVerified === 'true') rideFilter.isVerified = true;
    if (isVerified === 'false') rideFilter.isVerified = false;

    if (search && String(search).trim() !== '') {
      const pattern = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      rideFilter.$or = [
        { driverName: pattern },
        { from: pattern },
        { to: pattern },
        { vehicle: pattern },
        { vehicleNumber: pattern },
      ];

      const matchingUsers = await User.find({
        $or: [{ name: pattern }, { email: pattern }, { phone: pattern }],
      }).select('_id');

      bookingFilter.$or = [
        { bookingNumber: pattern },
        { studentName: pattern },
        { studentEmail: pattern },
        { studentPhone: pattern },
        { driverName: pattern },
        { pickupName: pattern },
        { destName: pattern },
        ...(matchingUsers.length > 0 ? [{ user: { $in: matchingUsers.map((u) => u._id) } }] : []),
      ];
    }

    const [rides, bookings] = await Promise.all([
      Ride.find(rideFilter).sort({ createdAt: -1 }),
      RideBooking.find(bookingFilter)
        .populate('user', 'name email phone')
        .populate('ride', 'date time vehicleNumber')
        .sort({ createdAt: -1 }),
    ]);

    return res.status(200).json({
      success: true,
      ridesCount: rides.length,
      bookingsCount: bookings.length,
      rides,
      bookings,
    });
  } catch (error) {
    console.error('Admin get rides error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error fetching rides.' });
  }
};

/**
 * @desc    Update a published ride (verify/unverify or adjust seats)
 * @route   PUT /api/admin/rides/:id
 * @access  Private (ADMIN)
 */
const updateAdminRide = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid ride ID format.' });
    }

    const updates = {};
    if (req.body.isVerified !== undefined) updates.isVerified = Boolean(req.body.isVerified);
    if (req.body.availableSeats !== undefined) {
      const seats = Number(req.body.availableSeats);
      if (Number.isNaN(seats) || seats < 0) {
        return res.status(400).json({ success: false, message: 'availableSeats must be >= 0.' });
      }
      updates.availableSeats = seats;
    }

    const ride = await Ride.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
    if (!ride) {
      return res.status(404).json({ success: false, message: 'Ride not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Ride updated successfully.',
      ride,
    });
  } catch (error) {
    console.error('Admin update ride error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error updating ride.' });
  }
};

/**
 * @desc    Remove an inappropriate or unavailable ride listing
 * @route   DELETE /api/admin/rides/:id
 * @access  Private (ADMIN)
 */
const deleteAdminRide = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid ride ID format.' });
    }

    const deleted = await Ride.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Ride not found.' });
    }

    return res.status(200).json({
      success: true,
      message: 'Ride removed successfully.',
    });
  } catch (error) {
    console.error('Admin delete ride error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error removing ride.' });
  }
};

/**
 * @desc    Update a ride booking status
 * @route   PUT /api/admin/rides/bookings/:id/status
 * @access  Private (ADMIN)
 */
const updateRideBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID format.' });
    }

    if (!['Confirmed', 'Completed', 'Cancelled'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be Confirmed, Completed, or Cancelled.',
      });
    }

    const existingBooking = await RideBooking.findById(id);
    if (!existingBooking) {
      return res.status(404).json({ success: false, message: 'Ride booking not found.' });
    }

    if (status === 'Cancelled') {
      const cancelled = await RideBooking.findOneAndUpdate(
        { _id: id, status: { $ne: 'Cancelled' } },
        { $set: { status: 'Cancelled' } },
        { new: true, runValidators: true }
      )
        .populate('user', 'name email phone')
        .populate('ride', 'date time vehicleNumber');

      if (!cancelled) {
        return res.status(400).json({ success: false, message: 'Ride booking is already cancelled.' });
      }

      if (cancelled.ride) {
        const rideDocId = cancelled.ride._id || cancelled.ride;
        await Ride.findByIdAndUpdate(rideDocId, {
          $inc: { availableSeats: cancelled.seatsBooked || 1 },
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Ride booking cancelled and seats restored.',
        booking: cancelled,
      });
    }

    const booking = await RideBooking.findByIdAndUpdate(
      id,
      { status },
      { new: true, runValidators: true }
    )
      .populate('user', 'name email phone')
      .populate('ride', 'date time vehicleNumber');

    return res.status(200).json({
      success: true,
      message: 'Ride booking status updated.',
      booking,
    });
  } catch (error) {
    console.error('Admin update booking status error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error updating booking status.' });
  }
};

/**
 * @desc    Real MongoDB aggregation analytics for Admin Analytics page
 * @route   GET /api/admin/analytics
 * @access  Private (ADMIN)
 */
const getAnalytics = async (req, res) => {
  try {
    const [
      ordersTimelineAgg,
      topFoodItemsAgg,
      topGroceryItemsAgg,
      userRegAgg,
      orderStatusAgg,
      ratingBreakdownAgg,
      rideBookingStatsAgg,
      totalRides,
    ] = await Promise.all([
      // Food orders, grocery orders, and revenue over time (grouped by YYYY-MM-DD)
      Order.aggregate([
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
            },
            foodOrders: {
              $sum: { $cond: [{ $eq: ['$type', 'food'] }, 1, 0] },
            },
            groceryOrders: {
              $sum: { $cond: [{ $eq: ['$type', 'grocery'] }, 1, 0] },
            },
            revenue: {
              $sum: { $cond: [{ $ne: ['$status', 'Cancelled'] }, '$total', 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      // Most ordered food items from actual Order documents
      Order.aggregate([
        { $match: { type: 'food', status: { $ne: 'Cancelled' } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.name',
            quantitySold: { $sum: '$items.qty' },
            revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } },
          },
        },
        { $sort: { quantitySold: -1, revenue: -1 } },
        { $limit: 5 },
      ]),
      // Most ordered grocery items from actual Order documents
      Order.aggregate([
        { $match: { type: 'grocery', status: { $ne: 'Cancelled' } } },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.name',
            quantitySold: { $sum: '$items.qty' },
            revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } },
          },
        },
        { $sort: { quantitySold: -1, revenue: -1 } },
        { $limit: 5 },
      ]),
      // User registration trends by date
      User.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      // Order status distribution
      Order.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      // Rating distribution (1 to 5 stars)
      Order.aggregate([
        { $match: { rating: { $ne: null } } },
        { $group: { _id: '$rating', count: { $sum: 1 } } },
        { $sort: { _id: -1 } },
      ]),
      // Ride booking statistics
      RideBooking.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalFare: { $sum: '$fare' },
          },
        },
      ]),
      Ride.countDocuments(),
    ]);

    const totalRatingsCount = ratingBreakdownAgg.reduce((sum, r) => sum + r.count, 0);
    const weightedRatingSum = ratingBreakdownAgg.reduce((sum, r) => sum + r._id * r.count, 0);
    const averageRating = totalRatingsCount > 0
      ? Number((weightedRatingSum / totalRatingsCount).toFixed(2))
      : 0;

    return res.status(200).json({
      success: true,
      analytics: {
        ordersOverTime: ordersTimelineAgg.map((row) => ({
          date: row._id,
          foodOrders: row.foodOrders,
          groceryOrders: row.groceryOrders,
          revenue: row.revenue,
        })),
        popularFoodItems: topFoodItemsAgg.map((item) => ({
          name: item._id,
          quantitySold: item.quantitySold,
          revenue: item.revenue,
        })),
        popularGroceryItems: topGroceryItemsAgg.map((item) => ({
          name: item._id,
          quantitySold: item.quantitySold,
          revenue: item.revenue,
        })),
        userRegistrations: userRegAgg.map((row) => ({
          date: row._id,
          count: row.count,
        })),
        orderStatusDistribution: orderStatusAgg.map((row) => ({
          status: row._id,
          count: row.count,
        })),
        ratings: {
          averageRating,
          totalRatings: totalRatingsCount,
          breakdown: [5, 4, 3, 2, 1].map((star) => ({
            stars: star,
            count: ratingBreakdownAgg.find((r) => r._id === star)?.count || 0,
          })),
        },
        rideStats: {
          totalPublishedRides: totalRides,
          totalBookings: rideBookingStatsAgg.reduce((s, r) => s + r.count, 0),
          totalFareVolume: rideBookingStatsAgg.reduce((s, r) => s + r.totalFare, 0),
          byStatus: rideBookingStatsAgg.map((r) => ({
            status: r._id,
            count: r.count,
          })),
        },
      },
    });
  } catch (error) {
    console.error('Admin analytics error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error generating analytics.' });
  }
};

/**
 * @desc    Get current ADMIN profile
 * @route   GET /api/admin/profile
 * @access  Private (ADMIN)
 */
const getAdminProfile = async (req, res) => {
  try {
    const admin = await User.findById(req.user.id);
    if (!admin) {
      return res.status(404).json({ success: false, message: 'Administrator not found.' });
    }
    return res.status(200).json({
      success: true,
      user: formatSafeUser(admin),
    });
  } catch (error) {
    console.error('Admin profile error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error fetching profile.' });
  }
};

/**
 * @desc    Update current ADMIN profile and optionally change password securely
 * @route   PUT /api/admin/profile
 * @access  Private (ADMIN)
 */
const updateAdminProfile = async (req, res) => {
  try {
    const { name, phone, avatar, currentPassword, newPassword } = req.body || {};
    const admin = await User.findById(req.user.id).select('+password');

    if (!admin) {
      return res.status(404).json({ success: false, message: 'Administrator not found.' });
    }

    if (name !== undefined) {
      const trimmedName = String(name).trim();
      if (trimmedName.length < 2) {
        return res.status(400).json({ success: false, message: 'Name must be at least 2 characters.' });
      }
      admin.name = trimmedName;
    }

    if (phone !== undefined) admin.phone = String(phone).trim();
    if (avatar !== undefined) admin.avatar = String(avatar).trim();

    // Handle optional secure password change
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password is required to set a new password.',
        });
      }

      if (String(newPassword).length < 6) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 6 characters long.',
        });
      }

      const isCurrentValid = await bcrypt.compare(String(currentPassword), admin.password);
      if (!isCurrentValid) {
        return res.status(401).json({
          success: false,
          message: 'Current password is incorrect.',
        });
      }

      const salt = await bcrypt.genSalt(10);
      admin.password = await bcrypt.hash(String(newPassword), salt);
    }

    await admin.save();

    return res.status(200).json({
      success: true,
      message: newPassword ? 'Profile and password updated successfully.' : 'Profile updated successfully.',
      user: formatSafeUser(admin),
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Invalid profile data.';
      return res.status(400).json({ success: false, message: firstMessage });
    }
    console.error('Admin update profile error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error updating profile.' });
  }
};

/**
 * @desc    List all student SOS requests with search & status filtering
 * @route   GET /api/admin/sos
 * @access  Private (ADMIN)
 */
const getAdminSos = async (req, res) => {
  try {
    const { search, status } = req.query;
    const filter = {};

    if (status && ['Active', 'Dispatched', 'Resolved', 'Cancelled'].includes(status)) {
      filter.status = status;
    }

    if (search && String(search).trim() !== '') {
      const pattern = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      filter.$or = [
        { requestNumber: pattern },
        { customerName: pattern },
        { customerEmail: pattern },
        { location: pattern },
        { emergencyType: pattern },
        { hospitalName: pattern },
      ];
    }

    const requests = await SOSRequest.find(filter)
      .populate('user', 'name email phone college')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });
  } catch (error) {
    console.error('Admin get SOS error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error fetching SOS requests.' });
  }
};

/**
 * @desc    Update SOS request status and optional admin note
 * @route   PUT /api/admin/sos/:id/status
 * @access  Private (ADMIN)
 */
const updateAdminSosStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminNote } = req.body || {};

    const allowed = ['Active', 'Dispatched', 'Resolved', 'Cancelled'];
    if (!allowed.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${allowed.join(', ')}.`,
      });
    }

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid SOS request ID format.' });
    }

    const sos = await SOSRequest.findById(id);
    if (!sos) {
      return res.status(404).json({ success: false, message: 'SOS request not found.' });
    }

    sos.status = status;
    if (adminNote !== undefined) {
      sos.adminNote = String(adminNote).trim();
    }
    if (status === 'Resolved') {
      sos.resolvedAt = new Date();
    }

    await sos.save();
    await sos.populate('user', 'name email phone college');

    return res.status(200).json({
      success: true,
      message: 'SOS status updated successfully.',
      sos,
    });
  } catch (error) {
    console.error('Admin update SOS status error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error updating SOS status.' });
  }
};

module.exports = {
  adminLogin,
  getDashboardData,
  getPlatformStats,
  getAllUsers,
  getUserDetails,
  updateUserRoleOrStatus,
  deleteUserByAdmin,
  getAdminFoods,
  getAdminGroceries,
  getAdminOrders,
  updateAdminOrderStatus,
  getAdminRatings,
  moderateRating,
  getAdminRides,
  updateAdminRide,
  deleteAdminRide,
  updateRideBookingStatus,
  getAdminSos,
  updateAdminSosStatus,
  getAnalytics,
  getAdminProfile,
  updateAdminProfile,
};
