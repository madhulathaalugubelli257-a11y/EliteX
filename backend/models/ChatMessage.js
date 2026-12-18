/**
 * ChatMessage Model (MongoDB / Mongoose)
 *
 * Stores EliteBot user prompts and bot responses scoped per authenticated student.
 */

const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String,
      required: [true, 'Conversation ID is required'],
      trim: true,
      index: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },

    message: {
      type: String,
      required: [true, 'Message content is required'],
      trim: true,
      maxlength: [1000, 'Message cannot exceed 1000 characters'],
    },

    sender: {
      type: String,
      enum: {
        values: ['user', 'bot'],
        message: 'Sender must be user or bot',
      },
      required: true,
    },

    intent: {
      type: String,
      trim: true,
      default: 'general_info',
    },

    followUps: {
      type: [String],
      default: [],
    },

    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);

module.exports = ChatMessage;
