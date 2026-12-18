/**
 * Order Routes (EliteEats & EliteMart)
 * Mounted at /api/orders in server.js.
 */

const express = require('express');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  cancelOrder,
  rateOrder,
} = require('../controllers/orderController');

const router = express.Router();

// All order endpoints require authentication
router.post('/', protect, createOrder);
router.get('/', protect, getOrders);
router.get('/:id', protect, getOrderById);
router.post('/:id/rate', protect, rateOrder);
router.put('/:id/cancel', protect, cancelOrder);
router.put('/:id/status', protect, authorizeRoles('VENDOR', 'ADMIN'), updateOrderStatus);

module.exports = router;
