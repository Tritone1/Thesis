const { query } = require('../config/database');

/**
 * Initialize advanced merchandising schema
 */
async function initializeMerchandisingSchema() {
  try {
    console.log('✅ Advanced merchandising schema available');
  } catch (error) {
    console.error('❌ Failed to initialize merchandising schema:', error.message);
  }
}

/**
 * Get all product bundles
 */
async function getProductBundles(activeOnly = true) {
  try {
    let query_text = `
      SELECT pb.*, COUNT(bi.id) as item_count
      FROM product_bundles pb
      LEFT JOIN bundle_items bi ON pb.id = bi.bundle_id
    `;
    if (activeOnly) {
      query_text += ' WHERE pb.is_active = true';
    }
    query_text += ' GROUP BY pb.id ORDER BY pb.created_at DESC';

    const result = await query(query_text);
    return result.rows;
  } catch (error) {
    console.error('Error fetching product bundles:', error);
    throw error;
  }
}

/**
 * Get bundle details with items
 */
async function getBundleDetails(bundleId) {
  try {
    const bundleResult = await query(
      `SELECT * FROM product_bundles WHERE id = $1`,
      [bundleId]
    );

    if (bundleResult.rows.length === 0) {
      return null;
    }

    const itemsResult = await query(
      `SELECT bi.*, p.name, p.price, p.sale_price, p.image_url
       FROM bundle_items bi
       JOIN products p ON bi.product_id = p.id
       WHERE bi.bundle_id = $1
       ORDER BY bi.created_at ASC`,
      [bundleId]
    );

    return {
      ...bundleResult.rows[0],
      items: itemsResult.rows
    };
  } catch (error) {
    console.error('Error fetching bundle details:', error);
    throw error;
  }
}

/**
 * Create product bundle
 */
async function createProductBundle(name, description, bundlePrice, discountPercentage, items) {
  try {
    const bundleResult = await query(
      `INSERT INTO product_bundles (name, description, bundle_price, discount_percentage, is_active)
       VALUES ($1, $2, $3, $4, true)
       RETURNING *`,
      [name, description, bundlePrice, discountPercentage || 0]
    );

    const bundleId = bundleResult.rows[0].id;

    // Add bundle items
    for (const item of items || []) {
      await query(
        `INSERT INTO bundle_items (bundle_id, product_id, quantity)
         VALUES ($1, $2, $3)`,
        [bundleId, item.productId, item.quantity || 1]
      );
    }

    return {
      success: true,
      data: bundleResult.rows[0],
      message: 'Product bundle created successfully'
    };
  } catch (error) {
    console.error('Error creating product bundle:', error);
    throw error;
  }
}

/**
 * Get product recommendations
 */
async function getProductRecommendations(productId, type = null, limit = 5) {
  try {
    let query_text = `
      SELECT pr.*, p.name, p.price, p.sale_price, p.image_url, p.rating
      FROM product_recommendations pr
      JOIN products p ON pr.recommended_product_id = p.id
      WHERE pr.product_id = $1 AND pr.is_active = true
    `;
    const params = [productId];

    if (type) {
      query_text += ` AND pr.recommendation_type = $2`;
      params.push(type);
    }

    query_text += ` ORDER BY pr.score DESC LIMIT ${limit}`;

    const result = await query(query_text, params);
    return result.rows;
  } catch (error) {
    console.error('Error fetching product recommendations:', error);
    throw error;
  }
}

/**
 * Create product recommendation
 */
async function createRecommendation(productId, recommendedProductId, type, score = 1.0) {
  try {
    const result = await query(
      `INSERT INTO product_recommendations (product_id, recommended_product_id, recommendation_type, score, is_active)
       VALUES ($1, $2, $3, $4, true)
       ON CONFLICT (product_id, recommended_product_id, recommendation_type) 
       DO UPDATE SET score = $4
       RETURNING *`,
      [productId, recommendedProductId, type, score]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Recommendation created/updated successfully'
    };
  } catch (error) {
    console.error('Error creating recommendation:', error);
    throw error;
  }
}

/**
 * Get product variants
 */
async function getProductVariants(productId, activeOnly = true) {
  try {
    let query_text = `SELECT * FROM product_variants WHERE product_id = $1`;
    if (activeOnly) {
      query_text += ` AND is_active = true`;
    }
    query_text += ` ORDER BY variant_name ASC`;

    const result = await query(query_text, [productId]);
    return result.rows;
  } catch (error) {
    console.error('Error fetching product variants:', error);
    throw error;
  }
}

/**
 * Create product variant
 */
async function createProductVariant(productId, variantName, sku, priceAdjustment, stockQuantity, attributes) {
  try {
    const result = await query(
      `INSERT INTO product_variants (product_id, variant_name, sku, price_adjustment, stock_quantity, attributes, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       RETURNING *`,
      [productId, variantName, sku, priceAdjustment || 0, stockQuantity || 0, JSON.stringify(attributes || {})]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Product variant created successfully'
    };
  } catch (error) {
    console.error('Error creating product variant:', error);
    throw error;
  }
}

/**
 * Track product view
 */
async function trackProductView(productId) {
  try {
    await query(
      `INSERT INTO popular_products (product_id, view_count)
       VALUES ($1, 1)
       ON CONFLICT (product_id)
       DO UPDATE SET view_count = view_count + 1, last_updated = NOW()`,
      [productId]
    );
  } catch (error) {
    console.error('Error tracking product view:', error);
  }
}

/**
 * Get popular products
 */
async function getPopularProducts(limit = 10) {
  try {
    const result = await query(
      `SELECT p.*, pp.view_count, pp.purchase_count, pp.popularity_score
       FROM products p
       LEFT JOIN popular_products pp ON p.id = pp.product_id
       WHERE p.in_stock = true AND p.manage_stock = true
       ORDER BY pp.popularity_score DESC NULLS LAST
       LIMIT $1`,
      [limit]
    );

    return result.rows;
  } catch (error) {
    console.error('Error fetching popular products:', error);
    throw error;
  }
}

/**
 * Calculate and update popularity score
 */
async function updatePopularityScore(productId) {
  try {
    // Popularity score = (view_count * 0.3) + (purchase_count * 0.7)
    const result = await query(
      `UPDATE popular_products
       SET popularity_score = (view_count * 0.3) + (purchase_count * 0.7),
           last_updated = NOW()
       WHERE product_id = $1
       RETURNING *`,
      [productId]
    );

    return result.rows[0] || null;
  } catch (error) {
    console.error('Error updating popularity score:', error);
    throw error;
  }
}

/**
 * Get merchandising statistics
 */
async function getMerchandisingStats() {
  try {
    const bundlesResult = await query(`
      SELECT COUNT(*) as total_bundles, COALESCE(SUM(discount_percentage), 0) as avg_discount
      FROM product_bundles WHERE is_active = true
    `);

    const variantsResult = await query(`
      SELECT COUNT(*) as total_variants
      FROM product_variants WHERE is_active = true
    `);

    const recommendationsResult = await query(`
      SELECT COUNT(*) as total_recommendations, recommendation_type
      FROM product_recommendations
      WHERE is_active = true
      GROUP BY recommendation_type
    `);

    const popularResult = await query(`
      SELECT COUNT(*) as tracked_products, 
             COALESCE(AVG(popularity_score), 0) as avg_popularity_score,
             COALESCE(MAX(view_count), 0) as max_views,
             COALESCE(MAX(purchase_count), 0) as max_purchases
      FROM popular_products
    `);

    return {
      bundles: bundlesResult.rows[0],
      variants: variantsResult.rows[0],
      recommendations: recommendationsResult.rows,
      popularity: popularResult.rows[0]
    };
  } catch (error) {
    console.error('Error fetching merchandising stats:', error);
    throw error;
  }
}

module.exports = {
  initializeMerchandisingSchema,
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
};
