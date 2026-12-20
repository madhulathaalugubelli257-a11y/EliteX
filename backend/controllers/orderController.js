/**
 * Order Controller
 *
 * Handles placing food/grocery orders, viewing order history with pagination,
 * cancelling orders (owner check), and updating order status (VENDOR/ADMIN).
 */

const crypto = require('crypto');
const mongoose = require('mongoose');
const Order = require('../models/Order');
const FoodItem = require('../models/FoodItem');
const GroceryItem = require('../models/GroceryItem');

/**
 * Generate a human-readable, collision-resistant order number (e.g. ELX-20261218-A81F2).
 */
const generateUniqueOrderNumber = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const datePart = `${year}${month}${day}`;

  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(5);
  let randomSuffix = '';
  for (let i = 0; i < 5; i += 1) {
    randomSuffix += alphabet[bytes[i] % alphabet.length];
  }

  return `ELX-${datePart}-${randomSuffix}`;
};

/**
 * Persist an Order document, safely retrying with a fresh orderNumber if an extremely rare duplicate occurs.
 */
const createOrderWithUniqueNumber = async (orderData, maxAttempts = 5) => {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const orderNumber = generateUniqueOrderNumber();
      return await Order.create({
        ...orderData,
        orderNumber,
      });
    } catch (error) {
      const isDuplicateOrderNumber =
        error?.code === 11000 &&
        (error?.keyPattern?.orderNumber || String(error?.message || '').includes('orderNumber'));

      if (!isDuplicateOrderNumber || attempt === maxAttempts) {
        throw error;
      }
    }
  }
};

/**
 * Look up a food or grocery product in MongoDB by ObjectId or legacyId.
 */
const findCatalogProduct = async (type, rawItem) => {
  const Model = type === 'food' ? FoodItem : GroceryItem;
  const rawId = rawItem?.itemId ?? rawItem?._id ?? rawItem?.id;

  if (rawId === undefined || rawId === null || String(rawId).trim() === '') {
    return null;
  }

  const idStr = String(rawId).trim();

  if (mongoose.Types.ObjectId.isValid(idStr)) {
    const byId = await Model.findById(idStr);
    if (byId) return byId;
  }

  if (type === 'food') {
    const numericId = Number(idStr);
    if (!Number.isNaN(numericId)) {
      return FoodItem.findOne({ legacyId: numericId });
    }
    return null;
  }

  return GroceryItem.findOne({ legacyId: idStr });
};

/**
 * @desc    Create a new order for the logged-in student
 * @route   POST /api/orders
 * @access  Private (STUDENT)
 */
const createOrder = async (req, res) => {
  try {
    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Only student accounts can place orders.',
      });
    }

    const { type, items } = req.body || {};

    if (!type || !['food', 'grocery'].includes(type)) {
      return res.status(400).json({
        success: false,
        message: 'Order type must be "food" or "grocery".',
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Order must include at least one item.',
      });
    }

    // Validate every requested item against MongoDB, ignoring any client-supplied prices or totals
    const formattedItems = [];
    const groceryUsage = new Map();

    for (const rawItem of items) {
      const qty = Number(rawItem?.qty ?? 1);
      if (!Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({
          success: false,
          message: 'Each item quantity must be a whole number of at least 1.',
        });
      }

      const product = await findCatalogProduct(type, rawItem);
      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Product not found in ${type === 'food' ? 'EliteEats' : 'EliteMart'} catalog.`,
        });
      }

      if (type === 'food') {
        if (product.isAvailable === false) {
          return res.status(400).json({
            success: false,
            message: `${product.name} is currently unavailable.`,
          });
        }
      } else {
        if (product.inStock === false || (typeof product.stock === 'number' && product.stock <= 0)) {
          return res.status(400).json({
            success: false,
            message: `${product.name} is currently out of stock.`,
          });
        }

        const key = product._id.toString();
        const prevEntry = groceryUsage.get(key) || { product, qty: 0 };
        const nextQty = prevEntry.qty + qty;
        if (typeof product.stock === 'number' && nextQty > product.stock) {
          return res.status(400).json({
            success: false,
            message: `Insufficient stock for ${product.name}. Available stock: ${product.stock}.`,
          });
        }
        groceryUsage.set(key, { product, qty: nextQty });
      }

      formattedItems.push({
        itemId: product._id.toString(),
        name: product.name,
        price: Number(product.price),
        qty,
        image: product.image || '',
        restaurantName: type === 'food' ? product.restaurant || '' : product.brand || '',
        category: product.category || '',
      });
    }

    // Deduct stock atomically for validated grocery items in MongoDB (roll back if any step fails)
    const deductedGroceries = [];
    const rollbackDeductedGroceries = async () => {
      for (const entry of deductedGroceries) {
        await GroceryItem.findByIdAndUpdate(entry.productId, {
          $inc: { stock: entry.qty, pooledOrders: -entry.qty },
          $set: { inStock: true },
        }).catch(() => {});
      }
    };

    if (type === 'grocery') {
      for (const { product, qty } of groceryUsage.values()) {
        const updatedProduct = await GroceryItem.findOneAndUpdate(
          {
            _id: product._id,
            inStock: true,
            stock: { $gte: qty },
          },
          {
            $inc: { stock: -qty, pooledOrders: qty },
          },
          { new: true }
        );

        if (!updatedProduct) {
          await rollbackDeductedGroceries();
          return res.status(400).json({
            success: false,
            message: `Insufficient stock for ${product.name}. Please adjust quantity and try again.`,
          });
        }

        deductedGroceries.push({ productId: product._id, qty });

        if (updatedProduct.stock <= 0) {
          await GroceryItem.findByIdAndUpdate(product._id, { inStock: false });
        }
      }
    }

    const subtotal = formattedItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    const deliveryFee = type === 'food' ? 15 : 0;
    const total = subtotal + deliveryFee;

    let order;
    try {
      order = await createOrderWithUniqueNumber({
        user: req.user.id,
        customerId: req.user.id,
        customerName: req.user.name,
        customerEmail: req.user.email,
        customerPhone: req.user.phone || '',
        customerCollege: req.user.college || '',
        type,
        items: formattedItems,
        subtotal,
        deliveryFee,
        total,
        status: 'Confirmed',
        date: new Date().toLocaleString('en-IN'),
      });
    } catch (createErr) {
      await rollbackDeductedGroceries();
      throw createErr;
    }

    return res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      order,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Invalid order data.';
      return res.status(400).json({ success: false, message: firstMessage });
    }
    console.error('Create order error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error placing order.',
    });
  }
};

/**
 * @desc    Get logged-in student's order history
 * @route   GET /api/orders
 * @access  Private (STUDENT)
 */
const getOrders = async (req, res) => {
  try {
    if (req.user.role === 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Admins must use /api/admin/orders for global order management.',
      });
    }

    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Only student accounts can retrieve personal order history.',
      });
    }

    const { type, status, page: pageQuery, limit: limitQuery } = req.query;

    const filter = {
      user: req.user.id,
    };

    if (type && ['food', 'grocery'].includes(type)) {
      filter.type = type;
    }

    if (status) {
      filter.status = status;
    }

    const page = Math.max(1, parseInt(pageQuery, 10) || 1);
    const limit = Math.max(1, parseInt(limitQuery, 10) || 50);
    const skip = (page - 1) * limit;

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Order.countDocuments(filter);

    return res.status(200).json({
      success: true,
      count: orders.length,
      total,
      page,
      limit,
      orders,
    });
  } catch (error) {
    console.error('Get orders error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching orders.',
    });
  }
};

/**
 * @desc    Get single order by ID or orderNumber (owner STUDENT only)
 * @route   GET /api/orders/:id
 * @access  Private (STUDENT)
 */
const getOrderById = async (req, res) => {
  try {
    if (req.user.role === 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Admins must use /api/admin/orders to inspect orders.',
      });
    }

    if (req.user.role !== 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Only student accounts can access student order details.',
      });
    }

    const { id } = req.params;
    let order = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      order = await Order.findById(id);
    } else {
      order = await Order.findOne({ orderNumber: id });
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
      });
    }

    if (order.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only view your own orders.',
      });
    }

    return res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    console.error('Get order by ID error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching order.',
    });
  }
};

/**
 * @desc    Update order status
 * @route   PUT /api/orders/:id/status
 * @access  Private (VENDOR, ADMIN)
 */
const updateOrderStatus = async (req, res) => {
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

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    // Vendors may only update orders containing at least one of their own products
    if (req.user.role === 'VENDOR') {
      const objectIds = order.items
        .map((item) => item.itemId)
        .filter((itemId) => mongoose.Types.ObjectId.isValid(itemId));

      const ownsFoodItem = objectIds.length > 0
        ? await FoodItem.exists({ _id: { $in: objectIds }, vendor: req.user.id })
        : false;
      const ownsGroceryItem = objectIds.length > 0
        ? await GroceryItem.exists({ _id: { $in: objectIds }, vendor: req.user.id })
        : false;

      if (!ownsFoodItem && !ownsGroceryItem) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. You can only update status for orders containing your own products.',
        });
      }
    }

    order.status = status;
    await order.save();

    return res.status(200).json({
      success: true,
      message: 'Order status updated successfully.',
      order,
    });
  } catch (error) {
    console.error('Update order status error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error updating order status.',
    });
  }
};

/**
 * @desc    Cancel an order (owner student or ADMIN)
 * @route   PUT /api/orders/:id/cancel
 * @access  Private
 */
const cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid order ID format.' });
    }

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (req.user.role !== 'ADMIN' && (req.user.role !== 'STUDENT' || order.user.toString() !== req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only cancel your own orders.',
      });
    }

    if (order.status === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Order is already cancelled.',
      });
    }

    if (order.status === 'Delivered') {
      return res.status(400).json({
        success: false,
        message: 'Delivered orders cannot be cancelled.',
      });
    }

    // Atomically transition from non-Cancelled/non-Delivered so duplicate cancellations cannot double-restore stock
    const cancelledOrder = await Order.findOneAndUpdate(
      { _id: order._id, status: { $nin: ['Cancelled', 'Delivered'] } },
      { $set: { status: 'Cancelled' } },
      { new: true }
    );

    if (!cancelledOrder) {
      return res.status(400).json({
        success: false,
        message: 'Order is already cancelled or delivered.',
      });
    }

    // Restore grocery stock exactly once when a grocery order transitions to Cancelled
    if (cancelledOrder.type === 'grocery') {
      for (const item of cancelledOrder.items || []) {
        if (mongoose.Types.ObjectId.isValid(item.itemId)) {
          await GroceryItem.findByIdAndUpdate(item.itemId, {
            $inc: { stock: Number(item.qty || 0), pooledOrders: -Number(item.qty || 0) },
            $set: { inStock: true },
          });
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Order cancelled successfully.',
      order: cancelledOrder,
    });
  } catch (error) {
    console.error('Cancel order error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error cancelling order.',
    });
  }
};

/**
 * @desc    Submit a 1-5 star rating and optional written review for an order
 * @route   POST /api/orders/:id/rate
 * @access  Private (Order owner only)
 */
const rateOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { rating, review = '' } = req.body || {};

    // 1. Validate rating value (1 to 5 stars)
    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be a whole number between 1 and 5.',
      });
    }

    // 2. Find order by MongoDB ObjectId or orderNumber
    let order = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      order = await Order.findById(id);
    } else {
      order = await Order.findOne({ orderNumber: id });
    }

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found.',
      });
    }

    // 3. Role & ownership check: prevent non-students or other users from rating someone else's order
    if (req.user.role !== 'STUDENT' || order.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only rate your own orders.',
      });
    }

    if (order.status === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cancelled orders cannot be rated.',
      });
    }

    // 4. Prevent duplicate ratings for the same order
    if (order.rating !== null && order.rating !== undefined) {
      return res.status(409).json({
        success: false,
        message: 'You have already rated this order.',
      });
    }

    // 5. Save rating and optional review in MongoDB
    order.rating = numericRating;
    order.review = String(review || '').trim();
    order.ratedAt = new Date();
    await order.save();

    return res.status(200).json({
      success: true,
      message: 'Thank you for rating your order!',
      order,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Invalid rating data.';
      return res.status(400).json({ success: false, message: firstMessage });
    }
    console.error('Rate order error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error submitting rating.',
    });
  }
};

module.exports = {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  rateOrder,
};
