/**
 * Wishlist Routes
 * API endpoints for wishlist management
 */

const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth');
const {
  addToWishlist,
  removeFromWishlist,
  getWishlistItems,
  isInWishlist,
  getWishlistCount,
  clearWishlist,
  updateWishlistItemNotes
} = require('../services/wishlistService');

// Middleware to ensure user is authenticated
router.use(authMiddleware);

/**
 * GET /api/wishlist
 * Get all wishlist items for authenticated user
 * Query params: page, limit
 */
router.get('/', async (req, res) => {
  try {
    const { page = 1, limit = 12 } = req.query;
    const userId = req.user.userId;

    const result = await getWishlistItems(userId, parseInt(page), parseInt(limit));

    res.json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
  } catch (error) {
    console.error('Wishlist fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching wishlist'
    });
  }
});

/**
 * GET /api/wishlist/count
 * Get number of items in user's wishlist
 */
router.get('/count', async (req, res) => {
  try {
    const userId = req.user.userId;
    const count = await getWishlistCount(userId);

    res.json({
      success: true,
      count
    });
  } catch (error) {
    console.error('Wishlist count error:', error);
    res.status(500).json({
      success: false,
      message: 'Error getting wishlist count'
    });
  }
});

/**
 * GET /api/wishlist/check/:productId
 * Check if specific product is in wishlist
 */
router.get('/check/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    const userId = req.user.userId;

    const inWishlist = await isInWishlist(userId, productId);

    res.json({
      success: true,
      inWishlist
    });
  } catch (error) {
    console.error('Wishlist check error:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking wishlist'
    });
  }
});

/**
 * POST /api/wishlist/add
 * Add product to wishlist
 * Body: { productId, notes (optional) }
 */
router.post('/add', async (req, res) => {
  try {
    const { productId, notes } = req.body;
    const userId = req.user.userId;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required'
      });
    }

    const result = await addToWishlist(userId, productId, notes || null);

    res.status(200).json({
      success: true,
      message: 'Product added to wishlist',
      itemId: result.itemId
    });
  } catch (error) {
    if (error.code === '23505') {
      // Unique constraint violation - product already in wishlist
      return res.status(200).json({
        success: true,
        message: 'Product already in wishlist'
      });
    }

    console.error('Add to wishlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Error adding to wishlist'
    });
  }
});

/**
 * DELETE /api/wishlist/remove/:productId
 * Remove product from wishlist
 */
router.delete('/remove/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    const userId = req.user.userId;

    const result = await removeFromWishlist(userId, productId);

    res.json(result);
  } catch (error) {
    console.error('Remove from wishlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Error removing from wishlist'
    });
  }
});

/**
 * DELETE /api/wishlist/:productId
 * Remove product from wishlist (direct endpoint)
 */
router.delete('/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    const userId = req.user.userId;

    const result = await removeFromWishlist(userId, productId);

    res.json(result);
  } catch (error) {
    console.error('Remove from wishlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Error removing from wishlist'
    });
  }
});

/**
 * PATCH /api/wishlist/notes/:productId
 * Update notes for a wishlisted product
 * Body: { notes }
 */
router.patch('/notes/:productId', async (req, res) => {
  try {
    const { productId } = req.params;
    const { notes } = req.body;
    const userId = req.user.userId;

    if (!notes) {
      return res.status(400).json({
        success: false,
        message: 'Notes are required'
      });
    }

    const result = await updateWishlistItemNotes(userId, productId, notes);

    res.json(result);
  } catch (error) {
    console.error('Update notes error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating notes'
    });
  }
});

/**
 * DELETE /api/wishlist/clear
 * Clear all items from wishlist
 */
router.delete('/clear', async (req, res) => {
  try {
    const userId = req.user.userId;
    const result = await clearWishlist(userId);

    res.json(result);
  } catch (error) {
    console.error('Clear wishlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Error clearing wishlist'
    });
  }
});

module.exports = router;
