/**
 * Grocery Controller (EliteMart)
 *
 * Implements REST CRUD, search, category & price filtering,
 * sorting, pagination, and vendor ownership checks.
 */

const mongoose = require('mongoose');
const GroceryItem = require('../models/GroceryItem');

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Helper to find a grocery item by MongoDB ObjectId or legacy string ID (e.g. 'g1').
 */
const findGroceryByIdOrLegacy = async (idParam) => {
  if (mongoose.Types.ObjectId.isValid(idParam)) {
    const byObjectId = await GroceryItem.findById(idParam);
    if (byObjectId) return byObjectId;
  }
  return GroceryItem.findOne({ legacyId: idParam });
};

/**
 * @desc    Get grocery items with search, filtering, sorting, and pagination
 * @route   GET /api/groceries
 * @access  Public
 */
const getAllGroceries = async (req, res) => {
  try {
    const {
      search,
      category,
      inStock,
      minPrice,
      maxPrice,
      sortBy,
      order,
      page: pageQuery,
      limit: limitQuery,
    } = req.query;

    const filter = {};

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (inStock === 'true') {
      filter.inStock = true;
    } else if (inStock === 'false') {
      filter.inStock = false;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined && minPrice !== '') {
        const minVal = Number(minPrice);
        if (Number.isNaN(minVal)) {
          return res.status(400).json({ success: false, message: 'minPrice must be a valid number.' });
        }
        filter.price.$gte = minVal;
      }
      if (maxPrice !== undefined && maxPrice !== '') {
        const maxVal = Number(maxPrice);
        if (Number.isNaN(maxVal)) {
          return res.status(400).json({ success: false, message: 'maxPrice must be a valid number.' });
        }
        filter.price.$lte = maxVal;
      }
    }

    if (search && String(search).trim() !== '') {
      filter.name = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
    }

    const sortObj = {};
    if (sortBy === 'price-asc') {
      sortObj.price = 1;
    } else if (sortBy === 'price-desc') {
      sortObj.price = -1;
    } else if (sortBy === 'saving') {
      sortObj.bulkSaving = -1;
    } else if (sortBy === 'popular') {
      sortObj.pooledOrders = -1;
    } else if (sortBy === 'price') {
      sortObj.price = order === 'desc' ? -1 : 1;
    } else {
      sortObj.createdAt = 1;
    }

    const page = Math.max(1, parseInt(pageQuery, 10) || 1);
    const limit = Math.max(1, parseInt(limitQuery, 10) || 150);
    const skip = (page - 1) * limit;

    const items = await GroceryItem.find(filter)
      .sort(sortObj)
      .skip(skip)
      .limit(limit);

    const total = await GroceryItem.countDocuments(filter);

    return res.status(200).json({
      success: true,
      count: items.length,
      total,
      page,
      limit,
      items,
    });
  } catch (error) {
    console.error('Get groceries error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching grocery items.',
    });
  }
};

/**
 * @desc    Get a single grocery item by ID
 * @route   GET /api/groceries/:id
 * @access  Public
 */
const getGroceryById = async (req, res) => {
  try {
    const item = await findGroceryByIdOrLegacy(req.params.id);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Grocery item not found.',
      });
    }

    return res.status(200).json({
      success: true,
      item,
    });
  } catch (error) {
    console.error('Get grocery by ID error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching grocery item.',
    });
  }
};

/**
 * @desc    Create a grocery item
 * @route   POST /api/groceries
 * @access  Private (VENDOR, ADMIN)
 */
const createGrocery = async (req, res) => {
  try {
    const { name, category, price, mrp, unit, image, inStock, stock, description, brand } = req.body || {};

    if (!name || !category || price === undefined || !unit) {
      return res.status(400).json({
        success: false,
        message: 'Name, category, price, and unit are required.',
      });
    }

    const numericPrice = Number(price);
    const numericMrp = mrp !== undefined ? Number(mrp) : numericPrice;
    const bulkSaving = Math.max(0, numericMrp - numericPrice);
    const discount = numericMrp > 0 ? Math.round((bulkSaving / numericMrp) * 100) : 0;

    const item = await GroceryItem.create({
      name,
      category,
      price: numericPrice,
      mrp: numericMrp,
      unit,
      image,
      inStock: inStock !== undefined ? Boolean(inStock) : true,
      bulkSaving,
      discount,
      stock: stock !== undefined ? Number(stock) : 50,
      description,
      brand,
      vendor: req.user.id,
    });

    return res.status(201).json({
      success: true,
      message: 'Grocery item created successfully.',
      item,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Invalid grocery data.';
      return res.status(400).json({ success: false, message: firstMessage });
    }
    console.error('Create grocery error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error creating grocery item.',
    });
  }
};

/**
 * @desc    Update a grocery item (owner vendor or ADMIN only)
 * @route   PUT /api/groceries/:id
 * @access  Private (VENDOR, ADMIN)
 */
const updateGrocery = async (req, res) => {
  try {
    const existing = await findGroceryByIdOrLegacy(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Grocery item not found.' });
    }

    if (req.user.role !== 'ADMIN' && existing.vendor?.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only update your own grocery listings.',
      });
    }

    const allowedFields = [
      'name',
      'category',
      'price',
      'mrp',
      'unit',
      'image',
      'inStock',
      'stock',
      'description',
      'brand',
      'deliveryTime',
    ];
    const updates = {};
    allowedFields.forEach((field) => {
      if (req.body && req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    const nextPrice = updates.price !== undefined ? Number(updates.price) : existing.price;
    const nextMrp = updates.mrp !== undefined ? Number(updates.mrp) : existing.mrp;
    updates.bulkSaving = Math.max(0, nextMrp - nextPrice);
    updates.discount = nextMrp > 0 ? Math.round((updates.bulkSaving / nextMrp) * 100) : 0;

    if (updates.stock !== undefined && Number(updates.stock) <= 0) {
      updates.inStock = false;
    }

    const updated = await GroceryItem.findByIdAndUpdate(existing._id, updates, {
      new: true,
      runValidators: true,
    });

    return res.status(200).json({
      success: true,
      message: 'Grocery item updated successfully.',
      item: updated,
    });
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('Update grocery error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error updating grocery item.',
    });
  }
};

/**
 * @desc    Delete a grocery item (owner vendor or ADMIN only)
 * @route   DELETE /api/groceries/:id
 * @access  Private (VENDOR, ADMIN)
 */
const deleteGrocery = async (req, res) => {
  try {
    const existing = await findGroceryByIdOrLegacy(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Grocery item not found.' });
    }

    if (req.user.role !== 'ADMIN' && existing.vendor?.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only delete your own grocery listings.',
      });
    }

    await GroceryItem.findByIdAndDelete(existing._id);
    return res.status(204).send();
  } catch (error) {
    console.error('Delete grocery error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error deleting grocery item.',
    });
  }
};

module.exports = {
  getAllGroceries,
  getGroceryById,
  createGrocery,
  updateGrocery,
  deleteGrocery,
};
