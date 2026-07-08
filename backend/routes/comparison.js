const express = require('express');
const { body, query, validationResult } = require('express-validator');
const { query: dbQuery } = require('../config/database');

const router = express.Router();

/**
 * POST /api/comparison/compare
 * Compare multiple products side-by-side
 * Body: { productIds: [uuid, uuid, ...] }
 */
router.post('/compare', async (req, res) => {
  try {
    const { productIds } = req.body;
    
    console.log('📥 Comparison request received with IDs:', productIds);

    // Validate input
    if (!productIds || !Array.isArray(productIds) || productIds.length < 2 || productIds.length > 4) {
      console.warn('❌ Invalid product IDs array');
      return res.status(400).json({
        success: false,
        message: 'Provide 2-4 product IDs for comparison'
      });
    }

    // Simple check: filter out empty strings
    const validIds = productIds.filter(id => id && String(id).trim());
    
    if (validIds.length < 2) {
      console.warn('❌ Less than 2 valid IDs after filtering');
      return res.status(400).json({
        success: false,
        message: 'Provide at least 2 valid product IDs'
      });
    }

    console.log('🔍 Comparing products with IDs:', validIds);

    // First check if products table has any data
    const countResult = await dbQuery('SELECT COUNT(*) as total FROM products');
    console.log('📊 Total products in DB:', countResult.rows[0].total);

    // Fetch product details - cast text IDs to UUID for comparison
    const result = await dbQuery(`
      SELECT 
        id,
        name,
        description,
        short_description,
        price,
        sale_price,
        sku,
        stock_quantity,
        in_stock,
        weight,
        dimensions_length,
        dimensions_width,
        dimensions_height,
        category_id,
        featured,
        status,
        created_at,
        (SELECT ROUND(AVG(rating), 1) FROM product_reviews WHERE product_id = p.id) as avg_rating,
        (SELECT COUNT(*) FROM product_reviews WHERE product_id = p.id) as review_count,
        (SELECT COUNT(*) FROM wishlist_items WHERE product_id = p.id) as wishlist_count,
        (SELECT json_agg(json_build_object('id', id, 'url', image_url, 'alt', alt_text) ORDER BY sort_order) 
         FROM product_images WHERE product_id = p.id LIMIT 5) as images
      FROM products p
      WHERE p.id::text = ANY($1)
      AND p.status = 'published'
    `, [validIds]);

    console.log('✅ Products found:', result.rows.length, 'for IDs:', validIds);

    if (result.rows.length === 0) {
      console.warn('⚠️ No published products found with provided IDs');
      return res.status(404).json({
        success: false,
        message: 'No products found with the provided IDs'
      });
    }

    // Get category names
    const categoryIds = result.rows
      .map(p => p.category_id)
      .filter(Boolean);

    let categoryMap = {};
    if (categoryIds.length > 0) {
      const categoryResult = await dbQuery(
        `SELECT id, name FROM categories WHERE id = ANY($1::uuid[])`,
        [categoryIds]
      );
      categoryResult.rows.forEach(cat => {
        categoryMap[cat.id] = cat.name;
      });
      console.log('📂 Categories loaded:', Object.keys(categoryMap).length);
    } else {
      console.log('⚠️ No categories to load');
    }

    // Enrich with category names
    const products = result.rows.map(p => ({
      ...p,
      category_name: categoryMap[p.category_id] || 'Uncategorized',
      images: p.images || [],
      avg_rating: p.avg_rating ? parseFloat(p.avg_rating) : 0,
      review_count: parseInt(p.review_count) || 0,
      wishlist_count: parseInt(p.wishlist_count) || 0
    }));

    // Generate comparison specs
    const specs = extractComparisonSpecs(products);

    console.log('✅ Comparison data ready, returning to client');
    res.json({
      success: true,
      data: {
        products,
        specs,
        totalProducts: products.length
      }
    });

  } catch (error) {
    console.error('❌ Error comparing products:', error.message);
    console.error('Stack:', error.stack);
    res.status(500).json({
      success: false,
      message: 'Error fetching comparison data',
      detail: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * GET /api/comparison/suggestions
 * Get comparison suggestions based on a product
 * Query: ?productId=uuid&limit=3
 */
router.get('/suggestions', [
  query('productId').isUUID().withMessage('Valid product ID required'),
  query('limit').optional().isInt({ min: 1, max: 5 }).toInt()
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

    const { productId, limit = 3 } = req.query;

    // Get the reference product
    const refResult = await dbQuery(
      `SELECT category_id, price FROM products WHERE id = $1 AND status = 'published'`,
      [productId]
    );

    if (refResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const { category_id, price } = refResult.rows[0];
    const priceRange = parseFloat(price) * 0.5; // ±50% price range

    // Find similar products in same category with similar price
    const suggestions = await dbQuery(`
      SELECT 
        id,
        name,
        price,
        sale_price,
        (SELECT ROUND(AVG(rating), 1) FROM product_reviews WHERE product_id = p.id) as avg_rating,
        (SELECT url FROM product_images WHERE product_id = p.id ORDER BY sort_order LIMIT 1) as image_url
      FROM products p
      WHERE 
        id != $1 
        AND category_id = $2
        AND status = 'published'
        AND price BETWEEN $3 AND $4
        AND in_stock = true
      ORDER BY RANDOM()
      LIMIT $5
    `, [productId, category_id, priceRange * 0.5, price + priceRange, limit]);

    res.json({
      success: true,
      data: suggestions.rows
    });

  } catch (error) {
    console.error('Error fetching comparison suggestions:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching suggestions'
    });
  }
});

/**
 * Extract and organize comparison specs from products
 */
function extractComparisonSpecs(products) {
  const specs = {
    pricing: [],
    physical: [],
    availability: [],
    social: []
  };

  products.forEach((product, index) => {
    const discountPercent = product.sale_price 
      ? Math.round(((product.price - product.sale_price) / product.price) * 100)
      : 0;

    if (index === 0) {
      // First product - set up categories
      specs.pricing = [
        { label: 'Regular Price', key: 'price' },
        { label: 'Sale Price', key: 'sale_price' },
        { label: 'Discount', key: 'discount' }
      ];
      specs.physical = [
        { label: 'Weight', key: 'weight', unit: 'kg' },
        { label: 'Dimensions (L×W×H)', key: 'dimensions', unit: 'cm' }
      ];
      specs.availability = [
        { label: 'Stock Status', key: 'in_stock' },
        { label: 'Quantity Available', key: 'stock_quantity' },
        { label: 'SKU', key: 'sku' }
      ];
      specs.social = [
        { label: 'Average Rating', key: 'avg_rating', unit: '★' },
        { label: 'Reviews', key: 'review_count' },
        { label: 'Wishlist Count', key: 'wishlist_count' }
      ];
    }
  });

  // Prepare values for each product
  const productValues = products.map(p => ({
    id: p.id,
    name: p.name,
    pricing: {
      price: `$${parseFloat(p.price).toFixed(2)}`,
      sale_price: p.sale_price ? `$${parseFloat(p.sale_price).toFixed(2)}` : 'N/A',
      discount: p.sale_price ? `${Math.round(((p.price - p.sale_price) / p.price) * 100)}% OFF` : 'No discount'
    },
    physical: {
      weight: p.weight ? `${p.weight} kg` : 'N/A',
      dimensions: p.dimensions_length && p.dimensions_width && p.dimensions_height
        ? `${p.dimensions_length}×${p.dimensions_width}×${p.dimensions_height}`
        : 'N/A'
    },
    availability: {
      in_stock: p.in_stock ? '✓ In Stock' : '✗ Out of Stock',
      stock_quantity: p.stock_quantity || 0,
      sku: p.sku
    },
    social: {
      avg_rating: p.avg_rating > 0 ? `${p.avg_rating}/5` : 'No ratings',
      review_count: p.review_count,
      wishlist_count: p.wishlist_count
    }
  }));

  return {
    categories: specs,
    products: productValues
  };
}

module.exports = router;
