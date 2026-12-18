/**
 * Chat Controller (EliteBot Assistant)
 *
 * Handles intent-based bot replies and per-user MongoDB persistence:
 * - POST   /api/chat/message
 * - GET    /api/chat/history
 * - DELETE /api/chat/history
 * - DELETE /api/chat/message/:id
 */

const mongoose = require('mongoose');
const ChatMessage = require('../models/ChatMessage');
const { generateBotReply } = require('../utils/chatIntentEngine');

const MAX_MESSAGE_LENGTH = 500;

/**
 * Derive deterministic per-student conversation ID from the verified JWT user ID.
 */
const buildConversationId = (userId) => `conv_${userId}`;

/**
 * @desc    Send a chat message, generate intent reply, and store both in MongoDB
 * @route   POST /api/chat/message
 * @access  Private (JWT required)
 */
const sendMessage = async (req, res) => {
  try {
    const rawMessage = req.body?.message;

    if (typeof rawMessage !== 'string' || rawMessage.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Message cannot be empty.',
      });
    }

    const trimmed = rawMessage.trim();
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`,
      });
    }

    const userId = req.user.id;
    const conversationId = buildConversationId(userId);
    const { intent, reply, followUps } = generateBotReply(trimmed);

    const userTimestamp = new Date();
    const botTimestamp = new Date(userTimestamp.getTime() + 1);

    const userMsg = await ChatMessage.create({
      conversationId,
      user: userId,
      message: trimmed,
      sender: 'user',
      intent,
      followUps: [],
      timestamp: userTimestamp,
    });

    const botMsg = await ChatMessage.create({
      conversationId,
      user: userId,
      message: reply,
      sender: 'bot',
      intent,
      followUps,
      timestamp: botTimestamp,
    });

    return res.status(201).json({
      success: true,
      conversationId,
      reply,
      intent,
      followUps,
      userMessage: userMsg,
      botMessage: botMsg,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Invalid chat message.';
      return res.status(400).json({ success: false, message: firstMessage });
    }
    console.error('Send chat message error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error processing chat message.',
    });
  }
};

/**
 * @desc    Retrieve the authenticated user's conversation history
 * @route   GET /api/chat/history
 * @access  Private (JWT required)
 */
const getChatHistory = async (req, res) => {
  try {
    // Reject explicit attempts to query another user's chat history
    if (req.query?.userId && String(req.query.userId) !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only access your own chat history.',
      });
    }

    const conversationId = buildConversationId(req.user.id);
    const messages = await ChatMessage.find({
      user: req.user.id,
      conversationId,
    })
      .sort({ timestamp: 1, createdAt: 1 })
      .limit(200);

    return res.status(200).json({
      success: true,
      conversationId,
      count: messages.length,
      messages,
    });
  } catch (error) {
    console.error('Get chat history error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching chat history.',
    });
  }
};

/**
 * @desc    Clear only the authenticated user's chat history
 * @route   DELETE /api/chat/history
 * @access  Private (JWT required)
 */
const clearChatHistory = async (req, res) => {
  try {
    if (req.query?.userId && String(req.query.userId) !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only clear your own chat history.',
      });
    }

    if (req.params?.conversationId && req.params.conversationId !== buildConversationId(req.user.id)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only clear your own conversation.',
      });
    }

    const result = await ChatMessage.deleteMany({ user: req.user.id });

    return res.status(200).json({
      success: true,
      message: 'Chat history cleared successfully.',
      deletedCount: result.deletedCount || 0,
    });
  } catch (error) {
    console.error('Clear chat history error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error clearing chat history.',
    });
  }
};

/**
 * @desc    Delete a specific chat message owned by the authenticated user
 * @route   DELETE /api/chat/message/:id
 * @access  Private (Owner only)
 */
const deleteChatMessage = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid message ID format.' });
    }

    const msg = await ChatMessage.findById(id);
    if (!msg) {
      return res.status(404).json({ success: false, message: 'Chat message not found.' });
    }

    if (msg.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only delete your own chat messages.',
      });
    }

    await ChatMessage.findByIdAndDelete(id);
    return res.status(200).json({
      success: true,
      message: 'Chat message deleted.',
    });
  } catch (error) {
    console.error('Delete chat message error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error deleting chat message.',
    });
  }
};

module.exports = {
  sendMessage,
  getChatHistory,
  clearChatHistory,
  deleteChatMessage,
};
