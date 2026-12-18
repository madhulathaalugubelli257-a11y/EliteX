/**
 * Vendor Controller
 *
 * Allows authenticated VENDOR users to manage ONLY their own food & grocery listings,
 * inspect orders containing their products, and view vendor-scoped sales summary.
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const FoodItem = require('../models/FoodItem');
const GroceryItem = require('../models/GroceryItem');
const Order = require('../models/Order');

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Project an order for vendor views without exposing other vendors' items or private customer PII.
 */
const sanitizeVendorOrder = (ord, productIdSet) => {
  const vendorItems = (ord.items || []).filter((item) => productIdSet.has(String(item.itemId)));
  const vendorSubtotal = vendorItems.reduce(
    (sum, i) => sum + Number(i.price || 0) * Number(i.qty || 0),
    0
  );
  const fullName = ord.customerName || ord.user?.name || 'Student';
  const displayCustomerName = fullName.split(' ')[0] || 'Student';

  return {
    _id: ord._id,
    orderNumber: ord.orderNumber,
    type: ord.type,
    status: ord.status,
    date: ord.date,
    createdAt: ord.createdAt,
    customerName: displayCustomerName,
    vendorItems,
    vendorSubtotal,
  };
};

/**
 * @desc    Dedicated Vendor Portal login (verifies role === 'VENDOR')
 * @route   POST /api/vendor/login
 * @access  Public (only succeeds for active VENDOR accounts)
 */
const vendorLogin = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'This vendor account has been deactivated.',
      });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (user.role !== 'VENDOR') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Vendor privileges are required to enter the Vendor Portal.',
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ success: false, message: 'Server auth configuration error.' });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.status(200).json({
      success: true,
      message: 'Vendor login successful.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        college: user.college,
        avatar: user.avatar,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error('Vendor login error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error during vendor login.' });
  }
};

/**
 * Helper to fetch the IDs of all FoodItem and GroceryItem products owned by this vendor.
 */
const getVendorProductIdSet = async (vendorId) => {
  const [foods, groceries] = await Promise.all([
    FoodItem.find({ vendor: vendorId }).select('_id'),
    GroceryItem.find({ vendor: vendorId }).select('_id'),
  ]);
  const ids = [...foods.map((f) => f._id.toString()), ...groceries.map((g) => g._id.toString())];
  return new Set(ids);
};

/**
 * @desc    Get vendor-scoped dashboard metrics & recent relevant orders
 * @route   GET /api/vendor/dashboard
 * @access  Private (VENDOR)
 */
const getVendorDashboard = async (req, res) => {
  try {
    const vendorId = req.user.id;
    const [myFoods, myGroceries] = await Promise.all([
      FoodItem.find({ vendor: vendorId }).select('_id name isAvailable price'),
      GroceryItem.find({ vendor: vendorId }).select('_id name inStock stock price category'),
    ]);

    const productIdList = [
      ...myFoods.map((f) => f._id.toString()),
      ...myGroceries.map((g) => g._id.toString()),
    ];
    const productIdSet = new Set(productIdList);

    let associatedOrders = [];
    if (productIdList.length > 0) {
      associatedOrders = await Order.find({ 'items.itemId': { $in: productIdList } })
        .sort({ createdAt: -1 })
        .lean();
    }

    let vendorRevenue = 0;
    let totalUnitsSold = 0;
    let pendingOrdersCount = 0;

    associatedOrders.forEach((ord) => {
      if (ord.status === 'Confirmed' || ord.status === 'Preparing') {
        pendingOrdersCount += 1;
      }
      if (ord.status !== 'Cancelled') {
        (ord.items || []).forEach((item) => {
          if (productIdSet.has(String(item.itemId))) {
            vendorRevenue += Number(item.price || 0) * Number(item.qty || 0);
            totalUnitsSold += Number(item.qty || 0);
          }
        });
      }
    });

    const lowStockItems = myGroceries.filter((g) => g.inStock === false || (typeof g.stock === 'number' && g.stock <= 15));
    const unavailableFoodsCount = myFoods.filter((f) => f.isAvailable === false).length;

    return res.status(200).json({
      success: true,
      summary: {
        myFoodCount: myFoods.length,
        myGroceryCount: myGroceries.length,
        unavailableFoodsCount,
        lowStockCount: lowStockItems.length,
        associatedOrdersCount: associatedOrders.length,
        pendingOrdersCount,
        totalUnitsSold,
        vendorRevenue,
      },
      lowStockItems: lowStockItems.slice(0, 5),
      recentOrders: associatedOrders.slice(0, 5).map((ord) => sanitizeVendorOrder(ord, productIdSet)),
    });
  } catch (error) {
    console.error('Vendor dashboard error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error loading vendor dashboard.',
    });
  }
};

/**
 * @desc    List food items owned by logged-in VENDOR
 * @route   GET /api/vendor/foods
 * @access  Private (VENDOR)
 */
const getVendorFoods = async (req, res) => {
  try {
    const { search, category } = req.query;
    const filter = { vendor: req.user.id };

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (search && String(search).trim() !== '') {
      const pattern = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      filter.$or = [{ name: pattern }, { restaurant: pattern }, { category: pattern }];
    }

    const items = await FoodItem.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: items.length,
      items,
    });
  } catch (error) {
    console.error('Vendor get foods error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching vendor food items.',
    });
  }
};

/**
 * @desc    List grocery items owned by logged-in VENDOR
 * @route   GET /api/vendor/groceries
 * @access  Private (VENDOR)
 */
const getVendorGroceries = async (req, res) => {
  try {
    const { search, category } = req.query;
    const filter = { vendor: req.user.id };

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (search && String(search).trim() !== '') {
      const pattern = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      filter.$or = [{ name: pattern }, { brand: pattern }, { category: pattern }];
    }

    const items = await GroceryItem.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: items.length,
      items,
    });
  } catch (error) {
    console.error('Vendor get groceries error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching vendor grocery items.',
    });
  }
};

/**
 * @desc    List orders containing products owned by logged-in VENDOR
 * @route   GET /api/vendor/orders
 * @access  Private (VENDOR)
 */
const getVendorOrders = async (req, res) => {
  try {
    const { status, search } = req.query;
    const productIdSet = await getVendorProductIdSet(req.user.id);
    const productIds = Array.from(productIdSet);

    if (productIds.length === 0) {
      return res.status(200).json({
        success: true,
        count: 0,
        orders: [],
      });
    }

    const filter = { 'items.itemId': { $in: productIds } };
    if (status && ['Confirmed', 'Preparing', 'Delivered', 'Cancelled'].includes(status)) {
      filter.status = status;
    }

    if (search && String(search).trim() !== '') {
      const pattern = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
      filter.$or = [
        { orderNumber: pattern },
        { customerName: pattern },
        { customerEmail: pattern },
        { 'items.name': pattern },
      ];
    }

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    const formatted = orders.map((ord) => sanitizeVendorOrder(ord, productIdSet));

    return res.status(200).json({
      success: true,
      count: formatted.length,
      orders: formatted,
    });
  } catch (error) {
    console.error('Vendor get orders error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching vendor orders.',
    });
  }
};

module.exports = {
  vendorLogin,
  getVendorDashboard,
  getVendorFoods,
  getVendorGroceries,
  getVendorOrders,
};
