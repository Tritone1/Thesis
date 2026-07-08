const express = require('express');
const router = express.Router();
const {
  getActivePickupLocations,
  getPickupLocationById,
  createPickupLocation,
  setOrderPickup,
  getOrderPickup,
  updatePickupStatus,
  cancelOrderPickup
} = require('../services/localPickupService');
const { authMiddleware: verify, adminMiddleware: isAdmin } = require('../middleware/auth');

/**
 * GET /api/pickup-locations
 * Get all active pickup locations, optionally filtered by city
 */
router.get('/', async (req, res) => {
  try {
    const { city } = req.query;
    const locations = await getActivePickupLocations(city);

    res.json({
      success: true,
      data: locations,
      message: 'Pickup locations fetched successfully'
    });
  } catch (error) {
    console.error('Error fetching pickup locations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch pickup locations',
      error: error.message
    });
  }
});

/**
 * GET /api/pickup-locations/:id
 * Get specific pickup location details
 */
router.get('/:id', async (req, res) => {
  try {
    const location = await getPickupLocationById(req.params.id);

    if (!location) {
      return res.status(404).json({
        success: false,
        message: 'Pickup location not found'
      });
    }

    res.json({
      success: true,
      data: location,
      message: 'Pickup location details retrieved'
    });
  } catch (error) {
    console.error('Error fetching pickup location:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch pickup location',
      error: error.message
    });
  }
});

/**
 * POST /api/pickup-locations
 * Create a new pickup location (admin only)
 */
router.post('/', verify, isAdmin, async (req, res) => {
  try {
    const {
      name,
      description,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country,
      phone,
      email,
      openingHours,
      maxDailyPickups
    } = req.body;

    // Validation
    if (!name || !addressLine1 || !city || !postalCode || !country) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: name, addressLine1, city, postalCode, country'
      });
    }

    const result = await createPickupLocation({
      name,
      description,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country,
      phone,
      email,
      openingHours,
      maxDailyPickups
    });

    res.status(201).json(result);
  } catch (error) {
    console.error('Error creating pickup location:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create pickup location',
      error: error.message
    });
  }
});

/**
 * GET /api/orders/:orderId/pickup
 * Get pickup details for an order
 */
router.get('/orders/:orderId', verify, async (req, res) => {
  try {
    // Verify user owns this order or is admin
    const order = await require('../models/product').getOrderById(req.params.orderId);
    if (!order || (req.user.userId !== order.user_id && !req.user.is_admin)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this order'
      });
    }

    const pickup = await getOrderPickup(req.params.orderId);

    if (!pickup) {
      return res.status(404).json({
        success: false,
        message: 'Order does not have a local pickup scheduled'
      });
    }

    res.json({
      success: true,
      data: pickup,
      message: 'Order pickup details retrieved'
    });
  } catch (error) {
    console.error('Error fetching order pickup:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch order pickup',
      error: error.message
    });
  }
});

/**
 * POST /api/orders/:orderId/pickup
 * Set local pickup for an order
 */
router.post('/orders/:orderId', verify, async (req, res) => {
  try {
    const { locationId, pickupDate, notes } = req.body;

    // Validation
    if (!locationId) {
      return res.status(400).json({
        success: false,
        message: 'locationId is required'
      });
    }

    // Verify user owns this order or is admin
    const order = await require('../models/product').getOrderById(req.params.orderId);
    if (!order || (req.user.userId !== order.user_id && !req.user.is_admin)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify this order'
      });
    }

    const result = await setOrderPickup(req.params.orderId, locationId, pickupDate, notes);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    console.error('Error setting order pickup:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to set order pickup',
      error: error.message
    });
  }
});

/**
 * PUT /api/orders/:orderId/pickup/status
 * Update pickup status (admin only)
 */
router.put('/orders/:orderId/status', verify, isAdmin, async (req, res) => {
  try {
    const { status, pickedUpByName } = req.body;

    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'Status is required'
      });
    }

    const result = await updatePickupStatus(req.params.orderId, status);

    if (result.success && status === 'picked_up' && pickedUpByName) {
      await require('../config/database').query(
        `UPDATE order_pickups SET picked_up_by_name = $1 WHERE order_id = $2`,
        [pickedUpByName, req.params.orderId]
      );
    }

    res.json(result);
  } catch (error) {
    console.error('Error updating pickup status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update pickup status',
      error: error.message
    });
  }
});

/**
 * DELETE /api/orders/:orderId/pickup
 * Cancel local pickup for an order
 */
router.delete('/orders/:orderId', verify, async (req, res) => {
  try {
    // Verify user owns this order or is admin
    const order = await require('../models/product').getOrderById(req.params.orderId);
    if (!order || (req.user.userId !== order.user_id && !req.user.is_admin)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify this order'
      });
    }

    const result = await cancelOrderPickup(req.params.orderId);
    res.json(result);
  } catch (error) {
    console.error('Error cancelling order pickup:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel order pickup',
      error: error.message
    });
  }
});

module.exports = router;


