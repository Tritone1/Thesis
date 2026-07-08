const express = require('express');
const { body, validationResult } = require('express-validator');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const {
  getActivePromotions,
  getPromotionByCode,
  getBuyXGetYPromotions,
  getVolumeDiscountPromotions,
  getCategoryDiscountPromotions,
  calculateVolumeDiscount,
  calculateCategoryDiscount,
  createPromotion,
  updatePromotion,
  applyPromotion,
  getPromotionById
} = require('../services/promotionService');

const router = express.Router();

/**
 * GET /api/promotions/active
 * Get all active promotions
 */
router.get('/active', async (req, res) => {
  try {
    const promotions = await getActivePromotions();
    res.json({
      success: true,
      data: promotions,
      message: 'Active promotions fetched'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch promotions',
      error: error.message
    });
  }
});

/**
 * GET /api/promotions/buy-x-get-y
 * Get Buy X Get Y promotions applicable to cart
 */
router.get('/buy-x-get-y', [
  body('cartItems').optional().isArray()
], async (req, res) => {
  try {
    const cartItems = req.body.cartItems || [];
    const promotions = await getBuyXGetYPromotions(cartItems);
    
    res.json({
      success: true,
      data: promotions,
      message: 'Buy X Get Y promotions fetched'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch Buy X Get Y promotions',
      error: error.message
    });
  }
});

/**
 * POST /api/promotions/volume-discounts
 * Get volume discount promotions for cart
 */
router.post('/volume-discounts', [
  body('cartItems').optional().isArray(),
  body('cartTotal').optional().isDecimal(),
  body('cartQuantity').optional().isInt({ min: 1 })
], async (req, res) => {
  try {
    const { cartItems = [], cartTotal = 0, cartQuantity = 0 } = req.body;
    const promotions = await getVolumeDiscountPromotions(cartItems);
    
    const discount = promotions.length > 0 
      ? calculateVolumeDiscount(promotions[0], cartTotal, cartQuantity)
      : 0;
    
    res.json({
      success: true,
      data: {
        promotions,
        applicableDiscount: discount,
        discountAmount: discount
      },
      message: 'Volume discounts fetched'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch volume discounts',
      error: error.message
    });
  }
});

/**
 * POST /api/promotions/category-discounts
 * Get category discount promotions for cart
 */
router.post('/category-discounts', [
  body('cartItems').optional().isArray()
], async (req, res) => {
  try {
    const { cartItems = [] } = req.body;
    const promotions = await getCategoryDiscountPromotions(cartItems);
    
    const discounts = promotions.map(promo => ({
      promotion: promo,
      discount: calculateCategoryDiscount(promo, cartItems)
    }));
    
    const totalDiscount = discounts.reduce((sum, d) => sum + d.discount, 0);
    
    res.json({
      success: true,
      data: {
        promotions,
        discounts,
        totalDiscount
      },
      message: 'Category discounts fetched'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch category discounts',
      error: error.message
    });
  }
});

/**
 * GET /api/promotions/:id
 * Get promotion by ID
 */
router.get('/:id', async (req, res) => {
  try {
    const promotion = await getPromotionById(req.params.id);
    
    if (!promotion) {
      return res.status(404).json({
        success: false,
        message: 'Promotion not found'
      });
    }

    res.json({
      success: true,
      data: promotion
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch promotion',
      error: error.message
    });
  }
});

/**
 * POST /api/promotions/check-code
 * Check if promotion code is valid
 */
router.post('/check-code', [
  body('code').notEmpty().trim().withMessage('Code required'),
  body('cartTotal').optional().isDecimal().withMessage('Cart total must be decimal'),
  body('cartQuantity').optional().isInt({ min: 1 }).withMessage('Cart quantity must be positive')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: errors.array()
      });
    }

    const { code, cartTotal = 0, cartQuantity = 0 } = req.body;
    const promotion = await getPromotionByCode(code.toUpperCase());

    if (!promotion) {
      return res.status(404).json({
        success: false,
        message: 'Promotion code not found or expired'
      });
    }

    let isApplicable = true;
    let discount = 0;
    const freeProduct = promotion.free_product_id ? { id: promotion.free_product_id } : null;

    // Check if applicable based on cart
    if (promotion.minimum_quantity && cartQuantity < promotion.minimum_quantity) {
      isApplicable = false;
    }

    if (promotion.minimum_amount && cartTotal < promotion.minimum_amount) {
      isApplicable = false;
    }

    // Calculate discount
    if (isApplicable) {
      if (promotion.discount_type === 'percentage') {
        discount = (cartTotal * promotion.discount_value) / 100;
      } else if (promotion.discount_type === 'fixed') {
        discount = promotion.discount_value;
      }
    }

    res.json({
      success: isApplicable,
      data: {
        id: promotion.id,
        code: promotion.code,
        name: promotion.name,
        discountType: promotion.discount_type,
        discountValue: promotion.discount_value,
        applicableDiscount: discount,
        freeProduct: freeProduct,
        minimumQuantity: promotion.minimum_quantity,
        minimumAmount: promotion.minimum_amount
      },
      message: isApplicable ? 'Promotion is valid' : 'Promotion requirements not met'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to check promotion code',
      error: error.message
    });
  }
});

/**
 * POST /api/promotions/apply
 * Apply promotion to order
 */
router.post('/apply', authMiddleware, [
  body('promotionId').notEmpty().withMessage('Promotion ID required'),
  body('orderId').optional(),
  body('discountAmount').isDecimal().withMessage('Discount amount must be decimal')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: errors.array()
      });
    }

    const { promotionId, orderId, discountAmount } = req.body;
    const customerId = req.user.userId;

    const result = await applyPromotion(promotionId, customerId, orderId, discountAmount);

    if (!result.success) {
      return res.status(400).json(result);
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to apply promotion',
      error: error.message
    });
  }
});

/**
 * POST /api/promotions (Admin only)
 * Create a new promotion
 */
router.post('/', authMiddleware, adminMiddleware, [
  body('name').notEmpty().trim().withMessage('Promotion name required'),
  body('promotionType').isIn(['buy_x_get_y', 'volume_discount', 'category_discount']).withMessage('Invalid promotion type'),
  body('discountType').optional().isIn(['percentage', 'fixed', 'free_item']).withMessage('Invalid discount type'),
  body('discountValue').optional().isDecimal().withMessage('Discount value must be decimal'),
  body('minimumQuantity').optional().isInt({ min: 1 }).withMessage('Minimum quantity must be positive'),
  body('minimumAmount').optional().isDecimal().withMessage('Minimum amount must be decimal')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: errors.array()
      });
    }

    const result = await createPromotion(req.body);
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create promotion',
      error: error.message
    });
  }
});

/**
 * PUT /api/promotions/:id (Admin only)
 * Update a promotion
 */
router.put('/:id', authMiddleware, adminMiddleware, [
  body('name').optional().notEmpty().trim(),
  body('status').optional().isIn(['active', 'inactive', 'archived']),
  body('endDate').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: errors.array()
      });
    }

    const result = await updatePromotion(req.params.id, req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update promotion',
      error: error.message
    });
  }
});

module.exports = router;
