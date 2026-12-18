/**
 * Vendor Routes
 * Mounted at /api/vendor in server.js.
 *
 * Protected strictly for authenticated VENDOR accounts.
 */

const express = require('express');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  vendorLogin,
  getVendorDashboard,
  getVendorFoods,
  getVendorGroceries,
  getVendorOrders,
} = require('../controllers/vendorController');

const router = express.Router();

// Dedicated Vendor login endpoint (verifies role === 'VENDOR')
router.post('/login', vendorLogin);

router.use(protect, authorizeRoles('VENDOR'));

router.get('/dashboard', getVendorDashboard);
router.get('/foods', getVendorFoods);
router.get('/groceries', getVendorGroceries);
router.get('/orders', getVendorOrders);

module.exports = router;
