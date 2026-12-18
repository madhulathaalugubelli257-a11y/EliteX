/**
 * FoodItem Model (MongoDB / Mongoose)
 *
 * Represents food menu items in EliteEats, optionally linked to a VENDOR user.
 */

const mongoose = require('mongoose');

const foodItemSchema = new mongoose.Schema(
  {
    legacyId: {
      type: Number,
      index: true,
      default: null,
    },

    name: {
      type: String,
      required: [true, 'Food name is required'],
      trim: true,
    },

    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },

    subCategory: {
      type: String,
      trim: true,
      default: '',
    },

    type: {
      type: String,
      enum: {
        values: ['veg', 'nonveg'],
        message: 'Food type must be veg or nonveg',
      },
      default: 'veg',
    },

    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },

    rating: {
      type: Number,
      default: 4.5,
      min: 0,
      max: 5,
    },

    deliveryTime: {
      type: String,
      trim: true,
      default: '25 mins',
    },

    restaurant: {
      type: String,
      required: [true, 'Restaurant name is required'],
      trim: true,
    },

    image: {
      type: String,
      trim: true,
      default: '',
    },

    description: {
      type: String,
      trim: true,
      default: '',
    },

    isPopular: {
      type: Boolean,
      default: false,
    },

    isRecommended: {
      type: Boolean,
      default: false,
    },

    isAvailable: {
      type: Boolean,
      default: true,
    },

    // Reference to the VENDOR user who owns this item (null for seeded catalog items)
    vendor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const FoodItem = mongoose.model('FoodItem', foodItemSchema);

module.exports = FoodItem;
