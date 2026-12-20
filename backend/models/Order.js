/**
 * Order Model (MongoDB / Mongoose)
 *
 * Stores student orders placed from EliteEats ('food') or EliteMart ('grocery').
 */

const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    itemId: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    qty: {
      type: Number,
      required: true,
      min: 1,
    },
    image: {
      type: String,
      default: '',
    },
    restaurantName: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    // Customer snapshot stored directly inside the order document (keeps existing orders compatible)
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    customerName: {
      type: String,
      trim: true,
      default: '',
    },

    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },

    customerPhone: {
      type: String,
      trim: true,
      default: '',
    },

    customerCollege: {
      type: String,
      trim: true,
      default: '',
    },

    type: {
      type: String,
      enum: {
        values: ['food', 'grocery'],
        message: 'Order type must be food or grocery',
      },
      required: true,
    },

    items: {
      type: [orderItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one item',
      },
    },

    subtotal: {
      type: Number,
      default: 0,
      min: 0,
    },

    deliveryFee: {
      type: Number,
      default: 0,
      min: 0,
    },

    total: {
      type: Number,
      required: true,
      min: 0,
    },

    status: {
      type: String,
      enum: ['Confirmed', 'Preparing', 'Delivered', 'Cancelled'],
      default: 'Confirmed',
    },

    date: {
      type: String,
      default: () => new Date().toLocaleString('en-IN'),
    },

    rating: {
      type: Number,
      min: [1, 'Rating must be between 1 and 5'],
      max: [5, 'Rating must be between 1 and 5'],
      default: null,
    },

    review: {
      type: String,
      trim: true,
      maxlength: [500, 'Review cannot exceed 500 characters'],
      default: '',
    },

    ratedAt: {
      type: Date,
      default: null,
    },

    ratingStatus: {
      type: String,
      enum: ['visible', 'flagged', 'hidden'],
      default: 'visible',
    },

    moderationNote: {
      type: String,
      trim: true,
      maxlength: [300, 'Moderation note cannot exceed 300 characters'],
      default: '',
    },

    moderatedAt: {
      type: Date,
      default: null,
    },

    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const Order = mongoose.model('Order', orderSchema);

module.exports = Order;
