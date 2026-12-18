/**
 * Chat Routes (EliteBot Assistant)
 * Mounted at /api/chat in server.js.
 *
 * Every endpoint requires a valid JWT via protect middleware.
 */

const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  sendMessage,
  getChatHistory,
  clearChatHistory,
  deleteChatMessage,
} = require('../controllers/chatController');

const router = express.Router();

router.use(protect);

router.post('/message', sendMessage);
router.get('/history', getChatHistory);
router.delete('/history', clearChatHistory);
router.delete('/history/:conversationId', clearChatHistory);
router.delete('/message/:id', deleteChatMessage);

module.exports = router;
