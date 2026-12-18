/**
 * SOS Routes (Emergency Assistance)
 * Mounted at /api/sos in server.js.
 */

const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  createSosRequest,
  getMySosRequests,
  cancelSosRequest,
} = require('../controllers/sosController');

const router = express.Router();

router.use(protect);

router.post('/', createSosRequest);
router.get('/my', getMySosRequests);
router.put('/:id/cancel', cancelSosRequest);

module.exports = router;
