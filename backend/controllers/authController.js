/**
 * Authentication & Profile Controller
 *
 * Handles:
 * - Student registration (POST /api/auth/register)
 * - User login with JWT generation (POST /api/auth/login)
 * - Authenticated user profile fetch (GET /api/auth/me)
 * - Authenticated user profile update (PUT /api/auth/profile)
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Formats a User document into a safe JSON object (never exposes password).
 */
const formatUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  college: user.college,
  branch: user.branch,
  year: user.year,
  avatar: user.avatar,
  profileImage: user.profileImage,
  isActive: user.isActive,
  joinedDate: user.createdAt,
  createdAt: user.createdAt,
});

/**
 * Helper to sign a JWT token with user ID and role.
 */
const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

/**
 * @desc    Register a new student account
 * @route   POST /api/auth/register
 * @access  Public
 */
const registerUser = async (req, res) => {
  try {
    const { name, email, password, phone, college, branch, year, avatar } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    if (typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    // Hash password with bcryptjs before saving to MongoDB
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Public registration always assigns STUDENT (never trust frontend role input)
    const newUser = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone ? String(phone).trim() : '',
      college: college ? String(college).trim() : '',
      branch: branch ? String(branch).trim() : '',
      year: year ? String(year).trim() : '',
      avatar: avatar ? String(avatar).trim() : '👤',
      role: 'STUDENT',
    });

    const token = process.env.JWT_SECRET ? generateToken(newUser) : undefined;

    return res.status(201).json({
      success: true,
      message: 'User registered successfully.',
      token,
      user: formatUserResponse(newUser),
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Invalid input data.';
      return res.status(400).json({
        success: false,
        message: firstMessage,
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    console.error('Register error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error while registering user.',
    });
  }
};

/**
 * @desc    Authenticate user and issue JWT token
 * @route   POST /api/auth/login
 * @access  Public
 */
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    // Explicitly select password because User schema sets select: false
    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Please contact an administrator.',
      });
    }

    const isPasswordValid = await bcrypt.compare(String(password), user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error('Login error: JWT_SECRET is not set in environment variables.');
      return res.status(500).json({
        success: false,
        message: 'Server authentication configuration error.',
      });
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: formatUserResponse(user),
    });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error while logging in.',
    });
  }
};

/**
 * @desc    Get current logged-in user's profile
 * @route   GET /api/auth/me
 * @access  Private (JWT required)
 */
const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      user: formatUserResponse(user),
    });
  } catch (error) {
    console.error('Get profile error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching profile.',
    });
  }
};

/**
 * @desc    Update current logged-in user's profile fields
 * @route   PUT /api/auth/profile
 * @access  Private (JWT required)
 */
const updateProfile = async (req, res) => {
  try {
    const { name, phone, college, branch, year, avatar, profileImage } = req.body || {};

    const allowedUpdates = {};
    if (name !== undefined) allowedUpdates.name = String(name).trim();
    if (phone !== undefined) allowedUpdates.phone = String(phone).trim();
    if (college !== undefined) allowedUpdates.college = String(college).trim();
    if (branch !== undefined) allowedUpdates.branch = String(branch).trim();
    if (year !== undefined) allowedUpdates.year = String(year).trim();
    if (avatar !== undefined) allowedUpdates.avatar = String(avatar).trim();
    if (profileImage !== undefined) allowedUpdates.profileImage = String(profileImage).trim();

    if (allowedUpdates.name !== undefined && allowedUpdates.name.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Name must be at least 2 characters long.',
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      allowedUpdates,
      { new: true, runValidators: true }
    );

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user: formatUserResponse(updatedUser),
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Invalid profile data.';
      return res.status(400).json({
        success: false,
        message: firstMessage,
      });
    }

    console.error('Update profile error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error updating profile.',
    });
  }
};

/**
 * @desc    Change logged-in user's password securely
 * @route   PUT /api/auth/password
 * @access  Private (JWT required)
 */
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    const user = await User.findById(req.user.id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(String(currentPassword), user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(String(newPassword), salt);
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    console.error('Change password error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error updating password.',
    });
  }
};

module.exports = {
  registerUser,
  loginUser,
  getCurrentUser,
  updateProfile,
  changePassword,
};
