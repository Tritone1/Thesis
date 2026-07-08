const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authMiddleware, adminMiddleware } = require('../middleware/auth');

/**
 * GET /api/admin/reviews/pending
 * Get pending reviews for moderation
 */
router.get('/pending', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    // Get pending reviews
    const reviewsResult = await query(`
      SELECT 
        rmq.id as moderation_id,
        pr.id as review_id,
        pr.product_id,
        p.name as product_name,
        u.first_name, u.last_name, u.email,
        pr.rating, pr.title, pr.review,
        pr.created_at,
        rmq.created_at as submitted_at
      FROM review_moderation_queue rmq
      JOIN product_reviews pr ON rmq.product_review_id = pr.id
      JOIN products p ON pr.product_id = p.id
      JOIN users u ON pr.user_id = u.id
      WHERE rmq.status = 'pending'
      ORDER BY rmq.created_at ASC
      LIMIT $1 OFFSET $2
    `, [limit, offset]);

    // Get total count
    const countResult = await query(
      `SELECT COUNT(*) as total FROM review_moderation_queue WHERE status = 'pending'`
    );

    const total = parseInt(countResult.rows[0].total);

    res.json({
      success: true,
      data: {
        reviews: reviewsResult.rows,
        pagination: {
          total,
          page: parseInt(page),
          pages: Math.ceil(total / limit),
          limit: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Error fetching pending reviews:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching reviews for moderation'
    });
  }
});

/**
 * POST /api/admin/reviews/:reviewId/approve
 * Approve a product review
 */
router.post('/:reviewId/approve', authMiddleware, adminMiddleware, [
  body('moderation_id').isUUID(),
  body('note').optional().trim().isLength({ max: 500 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { reviewId } = req.params;
    const { moderation_id, note } = req.body;

    // Update review status to approved
    await query(`
      UPDATE product_reviews
      SET is_approved = true, updated_at = NOW()
      WHERE id = $1
    `, [reviewId]);

    // Update moderation queue
    await query(`
      UPDATE review_moderation_queue
      SET status = 'approved', moderated_by = $1, moderation_note = $2, updated_at = NOW()
      WHERE id = $3
    `, [req.user.userId, note || 'Approved', moderation_id]);

    // Log action
    await query(`
      INSERT INTO audit_log (action, entity_type, entity_id, user_id, new_values, created_at)
      VALUES ($1, $2, $3, $4, $5, NOW())
    `, [
      'review_approved',
      'product_review',
      reviewId,
      req.user.userId,
      JSON.stringify({ status: 'approved' })
    ]);

    res.json({
      success: true,
      message: 'Review approved successfully'
    });
  } catch (error) {
    console.error('Error approving review:', error);
    res.status(500).json({
      success: false,
      message: 'Error approving review'
    });
  }
});

/**
 * POST /api/admin/reviews/:reviewId/reject
 * Reject a product review
 */
router.post('/:reviewId/reject', authMiddleware, adminMiddleware, [
  body('moderation_id').isUUID(),
  body('reason').trim().isLength({ min: 5, max: 500 }),
  body('send_notification').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { reviewId } = req.params;
    const { moderation_id, reason, send_notification = true } = req.body;

    // Get review details for notification
    const reviewResult = await query(
      `SELECT pr.user_id, u.email, pr.title, p.name 
       FROM product_reviews pr
       JOIN users u ON pr.user_id = u.id
       JOIN products p ON pr.product_id = p.id
       WHERE pr.id = $1`,
      [reviewId]
    );

    if (reviewResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    const reviewData = reviewResult.rows[0];

    // Update moderation queue
    await query(`
      UPDATE review_moderation_queue
      SET status = 'rejected', moderated_by = $1, moderation_note = $2, updated_at = NOW()
      WHERE id = $3
    `, [req.user.userId, reason, moderation_id]);

    // Delete or mark as not approved
    await query(`
      UPDATE product_reviews
      SET is_approved = false, updated_at = NOW()
      WHERE id = $1
    `, [reviewId]);

    // Log action
    await query(`
      INSERT INTO audit_log (action, entity_type, entity_id, user_id, new_values, created_at)
      VALUES ($1, $2, $3, $4, $5, NOW())
    `, [
      'review_rejected',
      'product_review',
      reviewId,
      req.user.userId,
      JSON.stringify({ status: 'rejected', reason })
    ]);

    // Send notification email to reviewer if requested
    if (send_notification) {
      const { sendReviewRejectionEmail } = require('../services/emailService');
      sendReviewRejectionEmail(
        reviewData.email,
        reviewData.title,
        reviewData.name,
        reason
      ).catch(err => console.error('Failed to send rejection email:', err.message));
    }

    res.json({
      success: true,
      message: 'Review rejected successfully'
    });
  } catch (error) {
    console.error('Error rejecting review:', error);
    res.status(500).json({
      success: false,
      message: 'Error rejecting review'
    });
  }
});

/**
 * POST /api/admin/reviews/mark-spam
 * Mark review as spam
 */
router.post('/:reviewId/spam', authMiddleware, adminMiddleware, [
  body('moderation_id').isUUID()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { reviewId } = req.params;
    const { moderation_id } = req.body;

    // Update moderation queue
    await query(`
      UPDATE review_moderation_queue
      SET status = 'spam', moderated_by = $1, moderation_note = $2, updated_at = NOW()
      WHERE id = $3
    `, [req.user.userId, 'Marked as spam', moderation_id]);

    // Delete review
    await query(`
      DELETE FROM product_reviews WHERE id = $1
    `, [reviewId]);

    res.json({
      success: true,
      message: 'Review marked as spam and deleted'
    });
  } catch (error) {
    console.error('Error marking review as spam:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking review as spam'
    });
  }
});

/**
 * GET /api/admin/reviews/stats
 * Get moderation statistics
 */
router.get('/stats', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const statsResult = await query(`
      SELECT 
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_count,
        COUNT(CASE WHEN status = 'approved' THEN 1 END) as approved_count,
        COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected_count,
        COUNT(CASE WHEN status = 'spam' THEN 1 END) as spam_count,
        ROUND(AVG(CAST(CASE WHEN status = 'approved' THEN (SELECT AVG(rating) FROM product_reviews WHERE is_approved = true) END AS DECIMAL)), 2) as avg_approved_rating
      FROM review_moderation_queue
    `);

    res.json({
      success: true,
      data: statsResult.rows[0]
    });
  } catch (error) {
    console.error('Error fetching moderation stats:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching statistics'
    });
  }
});

/**
 * GET /api/admin/reviews/dashboard
 * Get moderation dashboard data
 */
router.get('/dashboard', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    // Pending reviews by rating
    const byRatingResult = await query(`
      SELECT 
        pr.rating,
        COUNT(*) as count
      FROM review_moderation_queue rmq
      JOIN product_reviews pr ON rmq.product_review_id = pr.id
      WHERE rmq.status = 'pending'
      GROUP BY pr.rating
      ORDER BY pr.rating DESC
    `);

    // Recently approved
    const recentlyApprovedResult = await query(`
      SELECT 
        p.name,
        pr.rating,
        pr.title,
        rmq.updated_at
      FROM review_moderation_queue rmq
      JOIN product_reviews pr ON rmq.product_review_id = pr.id
      JOIN products p ON pr.product_id = p.id
      WHERE rmq.status = 'approved'
      ORDER BY rmq.updated_at DESC
      LIMIT 5
    `);

    // Moderator activity
    const moderatorActivityResult = await query(`
      SELECT 
        u.first_name || ' ' || u.last_name as moderator_name,
        COUNT(*) as reviews_moderated,
        COUNT(CASE WHEN rmq.status = 'approved' THEN 1 END) as approved,
        COUNT(CASE WHEN rmq.status = 'rejected' THEN 1 END) as rejected,
        COUNT(CASE WHEN rmq.status = 'spam' THEN 1 END) as spam
      FROM review_moderation_queue rmq
      JOIN users u ON rmq.moderated_by = u.id
      WHERE rmq.updated_at >= NOW() - INTERVAL '7 days'
      GROUP BY u.id, u.first_name, u.last_name
      ORDER BY COUNT(*) DESC
    `);

    res.json({
      success: true,
      data: {
        by_rating: byRatingResult.rows,
        recently_approved: recentlyApprovedResult.rows,
        moderator_activity: moderatorActivityResult.rows
      }
    });
  } catch (error) {
    console.error('Error fetching moderation dashboard:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching dashboard data'
    });
  }
});

module.exports = router;
