const express = require('express');
const router = express.Router();
const { query } = require('../config/database');
const {
  searchProducts,
  getSearchSuggestions,
  getSearchFacets,
  logSearchQuery,
  getTrendingSearches
} = require('../services/searchService');

// Enhanced full-text search endpoint
router.get('/search', async (req, res) => {
  try {
    const { 
      q = '', 
      category = '', 
      minPrice = 0, 
      maxPrice = 999999,
      seller = '',
      sort = 'newest',
      page = 1,
      limit = 12
    } = req.query;

    const offset = (page - 1) * limit;
    let whereConditions = [`p.status = 'published'`];
    let params = [];
    let paramCount = 1;

    // Use the new search service
    const searchResults = await searchProducts(q, 
      { 
        category, 
        minPrice, 
        maxPrice, 
        seller, 
        sort 
      }, 
      page, 
      limit
    );

    // Log the search query for analytics
    logSearchQuery(q, searchResults.data.length, req.user?.id);

    res.status(200).json({
      success: true,
      message: 'Products found',
      data: searchResults
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({
      success: false,
      message: 'Error searching products'
    });
  }
});

// Search suggestions/autocomplete endpoint
router.get('/suggestions', async (req, res) => {
  try {
    const { q = '', limit = 10 } = req.query;

    const suggestions = await getSearchSuggestions(q, parseInt(limit));

    res.status(200).json({
      success: true,
      data: suggestions
    });
  } catch (error) {
    console.error('Suggestions error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching suggestions'
    });
  }
});

// Search facets/filters endpoint
router.get('/facets', async (req, res) => {
  try {
    const { q = '' } = req.query;

    const facets = await getSearchFacets(q);

    res.status(200).json({
      success: true,
      data: facets
    });
  } catch (error) {
    console.error('Facets error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching facets'
    });
  }
});

// Trending searches endpoint
router.get('/trending', async (req, res) => {
  try {
    const { days = 7, limit = 10 } = req.query;

    const trending = await getTrendingSearches(parseInt(days), parseInt(limit));

    res.status(200).json({
      success: true,
      data: trending
    });
  } catch (error) {
    console.error('Trending error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching trending searches'
    });
  }
});

// Get featured products
router.get('/featured', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 8;

    // Select only highly rated products from approved reviews.
    const result = await query(`
      SELECT 
        p.id,
        p.name,
        p.description,
        p.price,
        p.sale_price,
        COALESCE(p.image_url, pi_primary.image_url) as image_url,
        p.sku,
        p.stock_quantity,
        p.in_stock,
        p.featured,
        c.name as category_name,
        u.first_name as seller_first_name,
        u.last_name as seller_last_name,
        sp.store_name,
        ar.average_rating,
        rc.review_count,
        p.created_at
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN users u ON p.seller_id = u.id
      LEFT JOIN seller_profiles sp ON u.id = sp.seller_id
      LEFT JOIN LATERAL (
        SELECT image_url
        FROM product_images
        WHERE product_id = p.id
        ORDER BY CASE WHEN is_primary THEN 0 ELSE 1 END, COALESCE(sort_order, 0), created_at
        LIMIT 1
      ) pi_primary ON true
      JOIN (
        SELECT product_id, COUNT(*) AS review_count
        FROM product_reviews
        WHERE is_approved = true
        GROUP BY product_id
      ) rc ON rc.product_id = p.id
      JOIN (
        SELECT product_id, AVG(rating) AS average_rating
        FROM product_reviews
        WHERE is_approved = true
        GROUP BY product_id
      ) ar ON ar.product_id = p.id
      WHERE p.status = 'published'
        AND p.in_stock = true
        AND ar.average_rating >= 4
      ORDER BY ar.average_rating DESC, rc.review_count DESC, p.created_at DESC
      LIMIT $1
    `, [limit]);

    res.status(200).json({
      success: true,
      message: 'Featured products (auto-selected by reviews)',
      data: result.rows
    });
  } catch (error) {
    console.error('Featured products error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching featured products'
    });
  }
});

// Get all categories
router.get('/categories', async (req, res) => {
  try {
    const result = await query(`
      SELECT 
        id,
        name,
        slug,
        description,
        image_url,
        (SELECT COUNT(*) FROM products WHERE category_id = categories.id AND status = 'published') as product_count
      FROM categories
      WHERE is_active = true
      ORDER BY name ASC
    `);

    res.status(200).json({
      success: true,
      message: 'Categories retrieved',
      data: result.rows
    });
  } catch (error) {
    console.error('Categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching categories'
    });
  }
});

// Get sellers/stores list
router.get('/sellers', async (req, res) => {
  try {
    const result = await query(`
      SELECT 
        u.id,
        u.first_name,
        u.last_name,
        sp.id as profile_id,
        sp.store_name,
        sp.store_slug,
        sp.description,
        sp.logo_url,
        sp.rating,
        sp.total_reviews,
        sp.total_sales,
        sp.is_verified,
        (SELECT COUNT(*) FROM products WHERE seller_id = u.id AND status = 'published') as product_count
      FROM users u
      LEFT JOIN seller_profiles sp ON u.id = sp.seller_id
      WHERE u.role = 'seller'
      ORDER BY sp.rating DESC NULLS LAST, sp.total_sales DESC NULLS LAST
    `);

    res.status(200).json({
      success: true,
      message: 'Sellers retrieved',
      data: result.rows
    });
  } catch (error) {
    console.error('Sellers error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching sellers'
    });
  }
});

module.exports = router;
