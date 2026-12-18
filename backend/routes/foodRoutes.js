/**
 * Food Routes (EliteEats)
 * Mounted at /api/foods in server.js.
 */

const express = require('express');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const {
  getAllFoods,
  getFoodById,
  getFoodReviews,
  createFood,
  updateFood,
  deleteFood,
} = require('../controllers/foodController');

const router = express.Router();

// Public catalog endpoints (search, filter, sort, paginate)
router.get('/', getAllFoods);
router.get('/:id/reviews', getFoodReviews);
router.get('/:id', getFoodById);

// Vendor / Admin protected CRUD endpoints
router.post('/', protect, authorizeRoles('VENDOR', 'ADMIN'), createFood);
router.put('/:id', protect, authorizeRoles('VENDOR', 'ADMIN'), updateFood);
router.delete('/:id', protect, authorizeRoles('VENDOR', 'ADMIN'), deleteFood);

module.exports = router;
