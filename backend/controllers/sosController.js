/**
 * SOS Controller (Emergency Assistance)
 *
 * Persists student SOS requests in MongoDB and lets students view/cancel their own requests.
 * Admin SOS management lives in adminController.js.
 */

const crypto = require('crypto');
const mongoose = require('mongoose');
const SOSRequest = require('../models/SOSRequest');

const generateSosNumber = () => {
  const now = new Date();
  const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(5);
  let suffix = '';
  for (let i = 0; i < 5; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `ELX-SOS-${datePart}-${suffix}`;
};

/**
 * @desc    Create an SOS request in MongoDB
 * @route   POST /api/sos
 * @access  Private
 */
const createSosRequest = async (req, res) => {
  try {
    const {
      location,
      emergencyType,
      hospitalName,
      hospitalContact,
      eta,
      notes,
    } = req.body || {};

    if (!location || !String(location).trim() || !emergencyType || !hospitalName) {
      return res.status(400).json({
        success: false,
        message: 'location, emergencyType, and hospitalName are required.',
      });
    }

    let created = null;
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      try {
        created = await SOSRequest.create({
          requestNumber: generateSosNumber(),
          user: req.user.id,
          customerId: req.user.id,
          customerName: req.user.name,
          customerEmail: req.user.email,
          customerPhone: req.user.phone || '',
          location: String(location).trim(),
          emergencyType: String(emergencyType).trim(),
          hospitalName: String(hospitalName).trim(),
          hospitalContact: hospitalContact ? String(hospitalContact).trim() : '',
          eta: eta ? String(eta).trim() : '10',
          driverName: 'Campus Medical Desk',
          driverPlate: 'CAMPUS-SOS-01',
          notes: notes ? String(notes).trim() : '',
          status: 'Active',
          date: new Date().toLocaleString('en-IN'),
        });
        break;
      } catch (err) {
        const isDup =
          err?.code === 11000 &&
          (err?.keyPattern?.requestNumber || String(err?.message || '').includes('requestNumber'));
        if (!isDup || attempt === 5) throw err;
      }
    }

    return res.status(201).json({
      success: true,
      simulatedDispatch: true,
      message:
        'Campus SOS request recorded in EliteX database. Notice: this academic demo does not contact external 108/102 emergency services.',
      sos: created,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const firstMessage = Object.values(error.errors)[0]?.message || 'Invalid SOS data.';
      return res.status(400).json({ success: false, message: firstMessage });
    }
    console.error('Create SOS error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error submitting SOS request.',
    });
  }
};

/**
 * @desc    Get current user's SOS request history
 * @route   GET /api/sos/my
 * @access  Private
 */
const getMySosRequests = async (req, res) => {
  try {
    const requests = await SOSRequest.find({ user: req.user.id }).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });
  } catch (error) {
    console.error('Get my SOS requests error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error fetching SOS history.',
    });
  }
};

/**
 * @desc    Cancel an active SOS request (owner or ADMIN)
 * @route   PUT /api/sos/:id/cancel
 * @access  Private
 */
const cancelSosRequest = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid SOS request ID format.' });
    }

    const sos = await SOSRequest.findById(id);
    if (!sos) {
      return res.status(404).json({ success: false, message: 'SOS request not found.' });
    }

    if (req.user.role !== 'ADMIN' && sos.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only cancel your own SOS requests.',
      });
    }

    if (sos.status === 'Resolved' || sos.status === 'Cancelled') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an SOS request that is already ${sos.status}.`,
      });
    }

    sos.status = 'Cancelled';
    await sos.save();

    return res.status(200).json({
      success: true,
      message: 'SOS request cancelled.',
      sos,
    });
  } catch (error) {
    console.error('Cancel SOS error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Server error cancelling SOS request.',
    });
  }
};

module.exports = {
  createSosRequest,
  getMySosRequests,
  cancelSosRequest,
};
