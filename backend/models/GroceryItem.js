/**
 * GroceryItem Model (MongoDB / Mongoose)
 *
 * Represents weekly pooled grocery products in EliteMart.
 */

const mongoose = require('mongoose');

const groceryItemSchema = new mongoose.Schema(
  {
    legacyId: {
      type: String,
      index: true,
      default: null,
    },

    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
    },

    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },

    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },

    mrp: {
      type: Number,
      required: [true, 'MRP is required'],
      min: [0, 'MRP cannot be negative'],
    },

    unit: {
      type: String,
      required: [true, 'Unit is required'],
      trim: true,
    },

    image: {
      type: String,
      trim: true,
      default: '',
    },

    inStock: {
      type: Boolean,
      default: true,
    },

    bulkSaving: {
      type: Number,
      default: 0,
      min: 0,
    },

    pooledOrders: {
      type: Number,
      default: 0,
      min: 0,
    },

    rating: {
      type: Number,
      default: 4.0,
      min: 0,
      max: 5,
    },

    stock: {
      type: Number,
      default: 50,
      min: 0,
    },

    description: {
      type: String,
      trim: true,
      default: '',
    },

    brand: {
      type: String,
      trim: true,
      default: 'EliteMart Choice',
    },

    discount: {
      type: Number,
      default: 0,
      min: 0,
    },

    deliveryTime: {
      type: String,
      trim: true,
      default: '15-30 mins',
    },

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

const GroceryItem = mongoose.model('GroceryItem', groceryItemSchema);

module.exports = GroceryItem;
