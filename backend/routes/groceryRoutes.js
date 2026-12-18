/**
 * Grocery Routes (EliteMart)
 * Mounted at /api/groceries in server.js.
 */

const express = require('express');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  getAllGroceries,
  getGroceryById,
  createGrocery,
  updateGrocery,
  deleteGrocery,
} = require('../controllers/groceryController');

const router = express.Router();

// Public catalog endpoints
router.get('/', getAllGroceries);
router.get('/:id', getGroceryById);

// Vendor / Admin protected CRUD endpoints
router.post('/', protect, authorizeRoles('VENDOR', 'ADMIN'), createGrocery);
router.put('/:id', protect, authorizeRoles('VENDOR', 'ADMIN'), updateGrocery);
router.delete('/:id', protect, authorizeRoles('VENDOR', 'ADMIN'), deleteGrocery);

module.exports = router;
