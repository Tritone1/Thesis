const express = require('express');
const { body, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');
const {
  createGiftCard,
  getGiftCardByCode,
  redeemGiftCard,
  getPurchasedGiftCards,
  getReceivedGiftCards,
  checkGiftCardBalance
} = require('../services/giftCardService');
const { sendGiftCardEmail } = require('../services/emailService');

const router = express.Router();

/**
 * GET /api/gift-cards
 * Get all gift cards (admin only)
 */
router.get('/', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;

    const countResult = await query('SELECT COUNT(*) as total FROM gift_cards');
    const cardsResult = await query(
      'SELECT * FROM gift_cards ORDER BY created_at DESC LIMIT $1 OFFSET $2',
      [limit, offset]
    );

    res.json({
      success: true,
      giftCards: cardsResult.rows,
      pagination: {
        page,
        limit,
        total: parseInt(countResult.rows[0].total),
        totalPages: Math.ceil(parseInt(countResult.rows[0].total) / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching gift cards:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching gift cards',
      error: error.message
    });
  }
});

/**
 * POST /api/gift-cards/purchase
 * Purchase a gift card
 */
router.post('/purchase', authMiddleware, [
  body('amount').isDecimal({ min: 10, max: 5000 }).withMessage('Amount must be between $10-$5000'),
  body('recipientEmail').isEmail().withMessage('Valid recipient email required'),
  body('recipientName').notEmpty().trim().withMessage('Recipient name required'),
  body('message').optional().trim().isLength({ max: 500 }),
  body('recipientNotify').optional().isBoolean()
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

    const { amount, recipientEmail, recipientName, message, recipientNotify } = req.body;
    const userId = req.user.userId;

    // Create gift card
    const giftCard = await createGiftCard(
      amount,
      userId,
      recipientEmail,
      recipientName,
      message,
      null // no expiration for now
    );

    // Send notification email if requested
    if (recipientNotify) {
      try {
        await sendGiftCardEmail(
          recipientEmail,
          recipientName,
          req.user.first_name,
          giftCard.code,
          amount,
          message
        );
      } catch (err) {
        console.error('Error sending gift card email:', err);
        // Don't fail the request if email fails
      }
    }

    res.json({
      success: true,
      message: 'Gift card purchased successfully',
      data: {
        code: giftCard.code,
        amount: giftCard.amount,
        recipientEmail: giftCard.recipient_email
      }
    });
  } catch (error) {
    console.error('Error purchasing gift card:', error);
    res.status(500).json({
      success: false,
      message: 'Error purchasing gift card'
    });
  }
});

/**
 * GET /api/gift-cards/balance/:code
 * Check gift card balance (public endpoint)
 */
router.get('/balance/:code', async (req, res) => {
  try {
    const { code } = req.params;
    const balance = await checkGiftCardBalance(code);

    res.json({
      success: true,
      data: balance
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      message: error.message || 'Gift card not found'
    });
  }
});

/**
 * GET /api/gift-cards/purchased
 * Get gift cards purchased by authenticated user
 */
router.get('/purchased', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    const cards = await getPurchasedGiftCards(userId);

    res.json({
      success: true,
      data: cards
    });
  } catch (error) {
    console.error('Error fetching purchased gift cards:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching gift cards'
    });
  }
});

/**
 * GET /api/gift-cards/received
 * Get gift cards received by authenticated user
 */
router.get('/received', authMiddleware, async (req, res) => {
  try {
    const email = req.user.email;
    const cards = await getReceivedGiftCards(email);

    res.json({
      success: true,
      data: cards
    });
  } catch (error) {
    console.error('Error fetching received gift cards:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching gift cards'
    });
  }
});

/**
 * POST /api/gift-cards/redeem
 * Redeem a gift card during checkout (called from payments)
 */
router.post('/redeem', authMiddleware, [
  body('code').notEmpty().trim().withMessage('Gift card code required'),
  body('amount').isDecimal({ min: 0.01 }).withMessage('Valid amount required'),
  body('orderId').optional().isUUID()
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

    const { code, amount, orderId } = req.body;
    const userId = req.user.userId;

    const result = await redeemGiftCard(code, amount, orderId, userId);

    res.json({
      success: true,
      message: `$${amount} redeemed successfully`,
      data: {
        remainingBalance: result.remainingBalance
      }
    });
  } catch (error) {
    console.error('Error redeeming gift card:', error);
    res.status(400).json({
      success: false,
      message: error.message || 'Error redeeming gift card'
    });
  }
});

/**
 * GET /api/gift-cards/:code
 * Get gift card details (admin only)
 */
router.get('/:code', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { code } = req.params;
    const giftCard = await getGiftCardByCode(code);

    if (!giftCard) {
      return res.status(404).json({
        success: false,
        message: 'Gift card not found'
      });
    }

    res.json({
      success: true,
      data: giftCard
    });
  } catch (error) {
    console.error('Error fetching gift card:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching gift card'
    });
  }
});

/**
 * GET /api/gift-cards/admin/list
 * List all gift cards (admin only)
 */
router.get('/admin/list', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const countResult = await query('SELECT COUNT(*) as total FROM gift_cards');
    const cardsResult = await query(
      'SELECT * FROM gift_cards ORDER BY created_at DESC LIMIT $1 OFFSET $2',
      [limit, offset]
    );

    res.json({
      success: true,
      data: cardsResult.rows,
      pagination: {
        page,
        limit,
        total: parseInt(countResult.rows[0].total),
        totalPages: Math.ceil(parseInt(countResult.rows[0].total) / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching gift cards:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching gift cards'
    });
  }
});

module.exports = router;
