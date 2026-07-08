const express = require('express');
const router = express.Router();
const {
  getProductBundles,
  getBundleDetails,
  createProductBundle,
  getProductRecommendations,
  createRecommendation,
  getProductVariants,
  createProductVariant,
  trackProductView,
  getPopularProducts,
  updatePopularityScore,
  getMerchandisingStats
} = require('../services/merchandisingService');

const { authMiddleware, adminMiddleware } = require('../middleware/auth');

/**
 * Get all product bundles (public)
 */
router.get('/bundles', async (req, res) => {
  try {
    const bundles = await getProductBundles(true);
    res.json({
      success: true,
      data: bundles,
      message: 'Product bundles retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching product bundles',
      error: error.message
    });
  }
});

/**
 * Get bundle details
 */
router.get('/bundles/:bundleId', async (req, res) => {
  try {
    const bundle = await getBundleDetails(req.params.bundleId);
    if (!bundle) {
      return res.status(404).json({
        success: false,
        message: 'Bundle not found'
      });
    }

    res.json({
      success: true,
      data: bundle,
      message: 'Bundle details retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching bundle details',
      error: error.message
    });
  }
});

/**
 * Create product bundle (admin only)
 */
router.post('/bundles', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { name, description, bundlePrice, discountPercentage, items } = req.body;

    if (!name || !bundlePrice) {
      return res.status(400).json({
        success: false,
        message: 'Bundle name and price are required'
      });
    }

    const result = await createProductBundle(name, description, bundlePrice, discountPercentage, items);
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating product bundle',
      error: error.message
    });
  }
});

/**
 * Get product recommendations
 */
router.get('/recommendations/:productId', async (req, res) => {
  try {
    const { type = null, limit = 5 } = req.query;
    const recommendations = await getProductRecommendations(req.params.productId, type, parseInt(limit));

    res.json({
      success: true,
      data: recommendations,
      message: 'Product recommendations retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching recommendations',
      error: error.message
    });
  }
});

/**
 * Create product recommendation (admin only)
 */
router.post('/recommendations', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { productId, recommendedProductId, type, score } = req.body;

    if (!productId || !recommendedProductId || !type) {
      return res.status(400).json({
        success: false,
        message: 'Product IDs and recommendation type are required'
      });
    }

    const result = await createRecommendation(productId, recommendedProductId, type, score);
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating recommendation',
      error: error.message
    });
  }
});

/**
 * Get product variants
 */
router.get('/variants/:productId', async (req, res) => {
  try {
    const variants = await getProductVariants(req.params.productId);

    res.json({
      success: true,
      data: variants,
      message: 'Product variants retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching variants',
      error: error.message
    });
  }
});

/**
 * Create product variant (admin only)
 */
router.post('/variants/:productId', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { variantName, sku, priceAdjustment, stockQuantity, attributes } = req.body;

    if (!variantName) {
      return res.status(400).json({
        success: false,
        message: 'Variant name is required'
      });
    }

    const result = await createProductVariant(
      req.params.productId,
      variantName,
      sku,
      priceAdjustment,
      stockQuantity,
      attributes
    );

    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating variant',
      error: error.message
    });
  }
});

/**
 * Track product view
 */
router.post('/track-view/:productId', async (req, res) => {
  try {
    await trackProductView(req.params.productId);
    res.json({
      success: true,
      message: 'Product view tracked successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error tracking product view',
      error: error.message
    });
  }
});

/**
 * Get popular products
 */
router.get('/popular/:limit?', async (req, res) => {
  try {
    const limit = parseInt(req.params.limit) || 10;
    const products = await getPopularProducts(limit);

    res.json({
      success: true,
      data: products,
      message: 'Popular products retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching popular products',
      error: error.message
    });
  }
});

/**
 * Get merchandising statistics (admin only)
 */
router.get('/admin/stats', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const stats = await getMerchandisingStats();

    res.json({
      success: true,
      data: stats,
      message: 'Merchandising statistics retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching statistics',
      error: error.message
    });
  }
});

module.exports = router;
