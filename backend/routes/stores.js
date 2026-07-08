const express = require('express');
const router = express.Router();
const { query } = require('../config/database');
const { authMiddleware } = require('../middleware/auth');

// Middleware to check if user is a seller
const sellerMiddleware = async (req, res, next) => {
  try {
    const result = await query(
      'SELECT role FROM users WHERE id = $1',
      [req.user.userId]
    );

    if (result.rows.length === 0 || result.rows[0].role !== 'seller') {
      return res.status(403).json({
        success: false,
        message: 'Only sellers can access this'
      });
    }
    next();
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error verifying seller access'
    });
  }
};

// Get public seller profile by slug
router.get('/public/:slug', async (req, res) => {
  try {
    const { slug } = req.params;

    const result = await query(`
      SELECT 
        u.id,
        u.first_name,
        u.last_name,
        u.email,
        sp.id as profile_id,
        sp.store_name,
        sp.store_slug,
        sp.description,
        sp.logo_url,
        sp.banner_url,
        sp.phone,
        sp.address,
        sp.city,
        sp.state,
        sp.postal_code,
        sp.country,
        sp.rating,
        sp.total_reviews,
        sp.total_sales,
        sp.is_verified,
        sp.created_at
      FROM seller_profiles sp
      JOIN users u ON sp.seller_id = u.id
      WHERE sp.store_slug = $1
    `, [slug]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Seller not found'
      });
    }

    const seller = result.rows[0];

    // Get seller's products with image fallback to product_images when products.image_url is null
    const productsResult = await query(`
      SELECT
        p.id,
        p.name,
        p.description,
        p.price,
        p.sale_price,
        COALESCE(p.image_url, (
          SELECT image_url FROM product_images
          WHERE product_id = p.id
          ORDER BY (CASE WHEN is_primary THEN 0 ELSE 1 END), COALESCE(sort_order, 0)
          LIMIT 1
        )) AS image_url,
        p.sku,
        p.stock_quantity,
        p.in_stock,
        $2 AS store_name,
        p.created_at
      FROM products p
      WHERE p.seller_id = $1 AND p.status = 'published'
      ORDER BY p.created_at DESC
      LIMIT 20
    `, [seller.id, seller.store_name]);

    // Get seller's reviews
    const reviewsResult = await query(`
      SELECT 
        sr.id,
        sr.rating,
        sr.title,
        sr.comment,
        u.first_name,
        u.last_name,
        sr.created_at
      FROM seller_reviews sr
      JOIN users u ON sr.reviewer_id = u.id
      WHERE sr.seller_id = $1
      ORDER BY sr.created_at DESC
      LIMIT 10
    `, [seller.id]);

    res.status(200).json({
      success: true,
      message: 'Seller profile retrieved',
      data: {
        seller,
        products: productsResult.rows,
        reviews: reviewsResult.rows
      }
    });
  } catch (error) {
    console.error('Get seller profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving seller profile'
    });
  }
});

// Get my seller profile (authenticated seller only)
router.get('/my-profile', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const result = await query(`
      SELECT 
        sp.*,
        u.first_name,
        u.last_name,
        u.email
      FROM seller_profiles sp
      JOIN users u ON sp.seller_id = u.id
      WHERE sp.seller_id = $1
    `, [req.user.userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Seller profile not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Seller profile retrieved',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Get my profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving profile'
    });
  }
});

// Create seller profile (first time)
router.post('/create', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const { storeName, storeSlug, description, phone, address, city, state, postalCode, country } = req.body;

    if (!storeName || !storeSlug) {
      return res.status(400).json({
        success: false,
        message: 'Store name and slug are required'
      });
    }

    // Check if profile already exists
    const existingCheck = await query(
      'SELECT id FROM seller_profiles WHERE seller_id = $1',
      [req.user.userId]
    );

    if (existingCheck.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Seller profile already exists'
      });
    }

    const result = await query(`
      INSERT INTO seller_profiles 
      (seller_id, store_name, store_slug, description, phone, address, city, state, postal_code, country)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `, [req.user.userId, storeName, storeSlug, description || null, phone || null, address || null, city || null, state || null, postalCode || null, country || null]);

    res.status(201).json({
      success: true,
      message: 'Seller profile created',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Create profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating seller profile'
    });
  }
});

// Update seller profile
router.put('/update', authMiddleware, sellerMiddleware, async (req, res) => {
  try {
    const { storeName, description, phone, address, city, state, postalCode, country, logoUrl, bannerUrl } = req.body;

    const result = await query(`
      UPDATE seller_profiles
      SET 
        store_name = COALESCE($1, store_name),
        description = COALESCE($2, description),
        phone = COALESCE($3, phone),
        address = COALESCE($4, address),
        city = COALESCE($5, city),
        state = COALESCE($6, state),
        postal_code = COALESCE($7, postal_code),
        country = COALESCE($8, country),
        logo_url = COALESCE($9, logo_url),
        banner_url = COALESCE($10, banner_url),
        updated_at = NOW()
      WHERE seller_id = $11
      RETURNING *
    `, [storeName, description, phone, address, city, state, postalCode, country, logoUrl, bannerUrl, req.user.userId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Seller profile not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Seller profile updated',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating seller profile'
    });
  }
});

module.exports = router;
