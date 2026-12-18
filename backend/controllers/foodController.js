/**
 * Food Controller (EliteEats)
 *
 * Implements REST CRUD, search ($regex + $options: 'i'), price range filtering ($gte, $lte),
 * sorting, pagination (.skip().limit()), and vendor ownership checks.
 */

const mongoose = require('mongoose');
const FoodItem = require('../models/FoodItem');
const Order = require('../models/Order');

/**
 * Helper to look up a food item by MongoDB ObjectId or legacy numeric ID.
 */
const findFoodByIdOrLegacy = async (idParam) => {
  if (mongoose.Types.ObjectId.isValid(idParam)) {
    return FoodItem.findById(idParam);
  }
  const numericId = Number(idParam);
  if (!Number.isNaN(numericId)) {
    return FoodItem.findOne({ legacyId: numericId });
  }
  return null;
};

/**
 * Escape special regex characters so user search strings are safe inside $regex.
 */
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * @desc    Get food items with search, filtering, sorting, and pagination
 * @route   GET /api/foods
 * @access  Public
 */
const getAllFoods = async (req, res) => {
  try {
    const {
      search,
      restaurant,
      category,
      type,
      minPrice,
      maxPrice,
      sortBy,
      order,
      includeUnavailable,
      page: pageQuery,
      limit: limitQuery,
    } = req.query;

    // 1. Build MongoDB filter object
    const filter = {};

    if (includeUnavailable !== 'true') {
      filter.isAvailable = { $ne: false };
    }

    if (category && category !== 'All') {
      filter.category = category;
    }

    if (type === 'veg' || type === 'nonveg') {
      filter.type = type;
    }

    if (restaurant && String(restaurant).trim() !== '') {
      const escapedRestaurant = escapeRegex(String(restaurant).trim());
      filter.restaurant = { $regex: escapedRestaurant, $options: 'i' };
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

    const trimmedSearch = search ? String(search).trim() : '';
    let namePriorityRegex = null;

    if (trimmedSearch !== '') {
      const searchPattern = { $regex: escapeRegex(trimmedSearch), $options: 'i' };
      namePriorityRegex = new RegExp(escapeRegex(trimmedSearch), 'i');

      // Search food fields first (name, description, category) so a restaurant
      // like "Biryani Zone" does not leak unrelated dishes (e.g. Jilebi) into
      // dish searches such as "Biryani". Only fall back to restaurant matching
      // when the query does not match any food item name, description, or category.
      const foodFieldQuery = {
        ...filter,
        $or: [
          { name: searchPattern },
          { description: searchPattern },
          { category: searchPattern },
        ],
      };

      const hasFoodMatch = await FoodItem.exists(foodFieldQuery);
      if (hasFoodMatch) {
        filter.$or = foodFieldQuery.$or;
      } else {
        filter.restaurant = searchPattern;
      }
    }

    // 2. Build sort object
    const sortObj = {};
    if (sortBy === 'price-asc') {
      sortObj.price = 1;
    } else if (sortBy === 'price-desc') {
      sortObj.price = -1;
    } else if (sortBy === 'rating') {
      sortObj.rating = -1;
    } else if (sortBy === 'time') {
      sortObj.deliveryTime = 1;
    } else if (sortBy === 'popularity') {
      sortObj.isPopular = -1;
      sortObj.rating = -1;
    } else if (sortBy === 'price') {
      sortObj.price = order === 'desc' ? -1 : 1;
    } else {
      sortObj.legacyId = 1;
      sortObj.createdAt = -1;
    }

    // 3. Pagination calculation
    const page = Math.max(1, parseInt(pageQuery, 10) || 1);
    const limit = Math.max(1, parseInt(limitQuery, 10) || 250);
    const skip = (page - 1) * limit;

    let items;
    const total = await FoodItem.countDocuments(filter);

    // When searching with default relevance sort, place exact/partial name matches
    // before description-only or category-only matches, then apply pagination.
    if (namePriorityRegex && (!sortBy || sortBy === 'default') && !filter.restaurant) {
      const allMatched = await FoodItem.find(filter).sort(sortObj);
      allMatched.sort((a, b) => {
        const aNameMatch = namePriorityRegex.test(a.name) ? 0 : 1;
        const bNameMatch = namePriorityRegex.test(b.name) ? 0 : 1;
        return aNameMatch - bNameMatch;
      });
      items = allMatched.slice(skip, skip + limit);
    } else {
      items = await FoodItem.find(filter)
        .sort(sortObj)
        .skip(skip)
        .limit(limit);
    }

    return res.status(200).json({
      success: true,
      count: items.length,
      total,
      page,
      limit,
      items,
    });
  } catch (error) {
    console.error('Get foods error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching food items.',
    });
  }
};

/**
 * @desc    Get a single food item by ID (Mongo ObjectId or legacyId)
 * @route   GET /api/foods/:id
 * @access  Public
 */
const getFoodById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id) && Number.isNaN(Number(id))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid food item ID format.',
      });
    }

    const item = await findFoodByIdOrLegacy(id);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Food item not found.',
      });
    }

    return res.status(200).json({
      success: true,
      item,
    });
  } catch (error) {
    console.error('Get food by ID error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching food item.',
    });
  }
};

/**
 * @desc    Create a new food item
 * @route   POST /api/foods
 * @access  Private (VENDOR, ADMIN)
 */
const createFood = async (req, res) => {
  try {
    const {
      name,
      category,
      subCategory,
      type,
      price,
      rating,
      deliveryTime,
      restaurant,
      image,
      description,
      isPopular,
      isRecommended,
      isAvailable,
    } = req.body || {};

    if (!name || !category || price === undefined || !restaurant) {
      return res.status(400).json({
        success: false,
        message: 'Name, category, price, and restaurant are required.',
      });
    }

    const food = await FoodItem.create({
      name,
      category,
      subCategory,
      type,
      price: Number(price),
      rating: rating !== undefined ? Number(rating) : 4.5,
      deliveryTime,
      restaurant,
      image,
      description,
      isPopular: Boolean(isPopular),
      isRecommended: Boolean(isRecommended),
      isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
      vendor: req.user.id,
    });

    return res.status(201).json({
      success: true,
      message: 'Food item created successfully.',
      item: food,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Invalid food data.';
      return res.status(400).json({ success: false, message: firstMessage });
    }
    console.error('Create food error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error creating food item.',
    });
  }
};

/**
 * @desc    Update a food item (owner vendor or ADMIN only)
 * @route   PUT /api/foods/:id
 * @access  Private (VENDOR, ADMIN)
 */
const updateFood = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) && Number.isNaN(Number(id))) {
      return res.status(400).json({ success: false, message: 'Invalid food item ID format.' });
    }

    const existing = await findFoodByIdOrLegacy(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Food item not found.' });
    }

    // Ownership check: vendors can only modify their own listings
    if (req.user.role !== 'ADMIN' && existing.vendor?.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only update your own food listings.',
      });
    }

    const allowedFields = [
      'name',
      'category',
      'subCategory',
      'type',
      'price',
      'rating',
      'deliveryTime',
      'restaurant',
      'image',
      'description',
      'isPopular',
      'isRecommended',
      'isAvailable',
    ];
    const updates = {};
    allowedFields.forEach((field) => {
      if (req.body && req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    const updated = await FoodItem.findByIdAndUpdate(existing._id, updates, {
      new: true,
      runValidators: true,
    });

    return res.status(200).json({
      success: true,
      message: 'Food item updated successfully.',
      item: updated,
    });
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('Update food error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error updating food item.',
    });
  }
};

/**
 * @desc    Delete a food item (owner vendor or ADMIN only)
 * @route   DELETE /api/foods/:id
 * @access  Private (VENDOR, ADMIN)
 */
const deleteFood = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) && Number.isNaN(Number(id))) {
      return res.status(400).json({ success: false, message: 'Invalid food item ID format.' });
    }

    const existing = await findFoodByIdOrLegacy(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Food item not found.' });
    }

    // Ownership check: vendors can only delete their own listings
    if (req.user.role !== 'ADMIN' && existing.vendor?.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only delete your own food listings.',
      });
    }

    await FoodItem.findByIdAndDelete(existing._id);
    return res.status(204).send();
  } catch (error) {
    console.error('Delete food error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error deleting food item.',
    });
  }
};

/**
 * @desc    Get visible student reviews for a food item (excludes hidden/flagged moderated reviews)
 * @route   GET /api/foods/:id/reviews
 * @access  Public
 */
const getFoodReviews = async (req, res) => {
  try {
    const food = await findFoodByIdOrLegacy(req.params.id);
    if (!food) {
      return res.status(404).json({ success: false, message: 'Food item not found.' });
    }

    const foodIdStr = food._id.toString();
    const matchValues = [foodIdStr];
    if (food.legacyId !== null && food.legacyId !== undefined) {
      matchValues.push(String(food.legacyId));
    }

    const ratedOrders = await Order.find({
      type: 'food',
      rating: { $ne: null },
      ratingStatus: 'visible',
      'items.itemId': { $in: matchValues },
    })
      .select('orderNumber rating review ratedAt createdAt customerName')
      .sort({ ratedAt: -1, createdAt: -1 })
      .limit(20)
      .lean();

    const reviews = ratedOrders.map((o) => ({
      orderNumber: o.orderNumber,
      rating: o.rating,
      review: o.review || '',
      ratedAt: o.ratedAt || o.createdAt,
      reviewerName: (o.customerName || 'Student').split(' ')[0] || 'Student',
    }));

    const averageRating =
      reviews.length > 0
        ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
        : null;

    return res.status(200).json({
      success: true,
      count: reviews.length,
      averageRating,
      reviews,
    });
  } catch (error) {
    console.error('Get food reviews error:', error.message);
    return res.status(500).json({ success: false, message: 'Server error fetching food reviews.' });
  }
};

module.exports = {
  getAllFoods,
  getFoodById,
  getFoodReviews,
  createFood,
  updateFood,
  deleteFood,
};
