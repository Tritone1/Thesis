/**
 * Full-Text Search Service
 * Provides advanced search functionality with ranking, autocomplete, and suggestions
 * Uses PostgreSQL full-text search for efficient queries
 */

const { query } = require('../config/database');

/**
 * Initialize search indices
 * Adds tsvector columns for full-text search
 */
async function initializeSearchIndices() {
  try {
    // Add tsvector column to products table if not exists
    await query(`
      ALTER TABLE products
      ADD COLUMN IF NOT EXISTS search_vector tsvector
    `);

    // Create or replace function to update search vector
    await query(`
      CREATE OR REPLACE FUNCTION update_product_search_vector()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.search_vector := to_tsvector('english', 
          COALESCE(NEW.name, '') || ' ' ||
          COALESCE(NEW.description, '') || ' ' ||
          COALESCE(NEW.short_description, '')
        );
        RETURN NEW;
      END
      $$ LANGUAGE plpgsql;
    `);

    // Create trigger to auto-update search vector
    await query(`
      DROP TRIGGER IF EXISTS products_search_vector_trigger ON products;
      CREATE TRIGGER products_search_vector_trigger
      BEFORE INSERT OR UPDATE ON products
      FOR EACH ROW
      EXECUTE FUNCTION update_product_search_vector()
    `);

    // Create full-text search index
    await query(`
      DROP INDEX IF EXISTS idx_products_search_vector;
      CREATE INDEX idx_products_search_vector ON products USING GIN (search_vector)
    `);

    // Update existing products
    await query(`
      UPDATE products
      SET search_vector = to_tsvector('english', 
        COALESCE(name, '') || ' ' ||
        COALESCE(description, '') || ' ' ||
        COALESCE(short_description, '')
      )
      WHERE search_vector IS NULL
    `);

    // Create search_logs table for analytics
    await query(`
      CREATE TABLE IF NOT EXISTS search_logs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        query TEXT NOT NULL,
        results_count INTEGER DEFAULT 0,
        user_id UUID,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log('✅ Search indices initialized successfully');
    return true;
  } catch (error) {
    console.error('Error initializing search indices:', error);
    throw error;
  }
}

/**
 * Full-text search products
 * @param {string} searchQuery - Search query string
 * @param {Object} filters - Filter options (category, minPrice, maxPrice, etc)
 * @param {number} page - Page number (1-indexed)
 * @param {number} limit - Results per page
 * @returns {Object} Search results with ranking
 */
async function searchProducts(searchQuery = '', filters = {}, page = 1, limit = 12) {
  try {
    const offset = (page - 1) * limit;
    let whereConditions = [`p.status = 'published'`];
    let params = [];
    let paramCount = 1;
    let selectFields = `
        p.*,
        COALESCE(p.image_url, pi_primary.image_url) as image_url,
        COALESCE(p.image_url, pi_primary.image_url) as primary_image,
        c.name as category_name,
        c.slug as category_slug,
        COALESCE(ar.avg_rating, 0) as average_rating,
        COALESCE(rc.review_count, 0) as review_count
      `;
    let orderBy = 'p.created_at DESC';

    // Full-text search with ranking
    if (searchQuery.trim()) {
      const searchQueryFormatted = searchQuery
        .split(/\s+/)
        .filter(word => word.length > 0)
        .map(word => `${word}:*`)
        .join(' & ');

      selectFields = `
        p.*,
        COALESCE(p.image_url, pi_primary.image_url) as image_url,
        COALESCE(p.image_url, pi_primary.image_url) as primary_image,
        c.name as category_name,
        c.slug as category_slug,
        COALESCE(ar.avg_rating, 0) as average_rating,
        COALESCE(rc.review_count, 0) as review_count,
        ts_rank(p.search_vector, to_tsquery('english', $${paramCount})) as rank
      `;
      
      whereConditions.push(`
        p.search_vector @@ to_tsquery('english', $${paramCount})
      `);
      
      params.push(searchQueryFormatted);
      paramCount++;
      orderBy = 'rank DESC, p.created_at DESC';
    }

    // Price filter
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      const minPrice = parseFloat(filters.minPrice) || 0;
      const maxPrice = parseFloat(filters.maxPrice) || 999999;
      
      whereConditions.push(`p.price >= $${paramCount} AND p.price <= $${paramCount + 1}`);
      params.push(minPrice, maxPrice);
      paramCount += 2;
    }

    // Category filter
    if (filters.category && filters.category !== 'all') {
      whereConditions.push(`c.slug = $${paramCount}`);
      params.push(filters.category);
      paramCount++;
    }

    // Seller filter
    if (filters.seller) {
      whereConditions.push(`u.first_name ILIKE $${paramCount}`);
      params.push(`%${filters.seller}%`);
      paramCount++;
    }

    // Sort options
    const sortOptions = {
      'newest': 'p.created_at DESC',
      'oldest': 'p.created_at ASC',
      'price-low': 'p.price ASC',
      'price-high': 'p.price DESC'
    };

    if (filters.sort && sortOptions[filters.sort]) {
      if (searchQuery.trim()) {
        orderBy = `rank DESC, ${sortOptions[filters.sort]}`;
      } else {
        orderBy = sortOptions[filters.sort];
      }
    }

    // Count total results
    const countResult = await query(
      `SELECT COUNT(*) as total FROM products p
       LEFT JOIN users u ON p.seller_id = u.id
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE ${whereConditions.join(' AND ')}`,
      params
    );
    const totalResults = parseInt(countResult.rows[0].total);

    // Get paginated results
    const searchResult = await query(
      `SELECT ${selectFields}
       FROM products p
       LEFT JOIN users u ON p.seller_id = u.id
       LEFT JOIN categories c ON p.category_id = c.id
       LEFT JOIN LATERAL (
         SELECT image_url
         FROM product_images
         WHERE product_id = p.id
         ORDER BY CASE WHEN is_primary THEN 0 ELSE 1 END, COALESCE(sort_order, 0), created_at
         LIMIT 1
       ) pi_primary ON true
       LEFT JOIN (
         SELECT product_id, AVG(rating) AS avg_rating
         FROM product_reviews
         WHERE is_approved = true
         GROUP BY product_id
       ) ar ON ar.product_id = p.id
       LEFT JOIN (
         SELECT product_id, COUNT(*) AS review_count
         FROM product_reviews
         WHERE is_approved = true
         GROUP BY product_id
       ) rc ON rc.product_id = p.id
       WHERE ${whereConditions.join(' AND ')}
       ORDER BY ${orderBy}
       LIMIT $${paramCount} OFFSET $${paramCount + 1}`,
      [...params, limit, offset]
    );

    return {
      success: true,
      data: searchResult.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalResults,
        pages: Math.ceil(totalResults / limit),
        hasMore: offset + limit < totalResults
      },
      query: searchQuery,
      filters: filters
    };
  } catch (error) {
    console.error('Search error:', error);
    throw error;
  }
}

/**
 * Get search suggestions/autocomplete
 * @param {string} searchQuery - Partial search query
 * @param {number} limit - Number of suggestions
 * @returns {Array} Matching product names and categories
 */
async function getSearchSuggestions(searchQuery = '', limit = 10) {
  try {
    if (!searchQuery || searchQuery.trim().length < 2) {
      return { success: true, suggestions: [] };
    }

    const searchPattern = `${searchQuery}%`;

    // Get matching product names
    const productNames = await query(
      `SELECT DISTINCT name as suggestion, 'product' as type, COUNT(*) as frequency
       FROM products
       WHERE name ILIKE $1 AND status = 'published'
       GROUP BY name
       ORDER BY frequency DESC
       LIMIT $2`,
      [searchPattern, limit]
    );

    // Get matching categories (from category_id reference)
    const categories = await query(
      `SELECT DISTINCT c.name as suggestion, 'category' as type, COUNT(*) as frequency
       FROM products p
       JOIN categories c ON p.category_id = c.id
       WHERE c.name ILIKE $1 AND p.status = 'published'
       GROUP BY c.name
       ORDER BY frequency DESC
       LIMIT $2`,
      [searchPattern, Math.ceil(limit / 2)]
    );

    const suggestions = [
      ...productNames.rows,
      ...categories.rows
    ].sort((a, b) => b.frequency - a.frequency).slice(0, limit);

    return {
      success: true,
      suggestions: suggestions.map(s => ({
        text: s.suggestion,
        type: s.type,
        frequency: s.frequency
      }))
    };
  } catch (error) {
    console.error('Suggestions error:', error);
    throw error;
  }
}

/**
 * Get search facets (filters available)
 * @returns {Object} Available facets with counts
 */
async function getSearchFacets(searchQuery = '', filters = {}) {
  try {
    let whereConditions = [`p.status = 'published'`];
    let params = [];
    let paramCount = 1;

    // Apply search query to facets
    if (searchQuery.trim()) {
      const searchQueryFormatted = searchQuery
        .split(/\s+/)
        .filter(word => word.length > 0)
        .map(word => `${word}:*`)
        .join(' & ');

      whereConditions.push(`
        p.search_vector @@ to_tsquery('english', $${paramCount})
      `);
      params.push(searchQueryFormatted);
      paramCount++;
    }

    // Categories
    const categoriesResult = await query(
      `SELECT c.name as category, COUNT(*) as count
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE ${whereConditions.join(' AND ')}
       GROUP BY c.name
       ORDER BY count DESC
       LIMIT 20`,
      params
    );

    // Price ranges
    const priceRanges = [
      { min: 0, max: 50, label: 'Under $50' },
      { min: 50, max: 100, label: '$50 - $100' },
      { min: 100, max: 250, label: '$100 - $250' },
      { min: 250, max: 500, label: '$250 - $500' },
      { min: 500, max: 1000, label: '$500 - $1000' },
      { min: 1000, max: 999999, label: 'Over $1000' }
    ];

    const priceCountsResult = await query(
      `SELECT 
        CASE 
          WHEN price < 50 THEN '0-50'
          WHEN price < 100 THEN '50-100'
          WHEN price < 250 THEN '100-250'
          WHEN price < 500 THEN '250-500'
          WHEN price < 1000 THEN '500-1000'
          ELSE '1000+'
        END as range,
        COUNT(*) as count
       FROM products p
       WHERE ${whereConditions.join(' AND ')}
       GROUP BY range`,
      params
    );

    return {
      success: true,
      facets: {
        categories: categoriesResult.rows.map(r => ({
          name: r.category || 'Uncategorized',
          count: parseInt(r.count)
        })),
        priceRanges: priceCountsResult.rows.map(r => {
          const priceRange = priceRanges.find(p => {
            const rangeKey = `${p.min}-${p.max === 999999 ? '+' : p.max}`;
            const resultKey = r.range;
            return rangeKey.split('-')[0] === resultKey.split('-')[0] || resultKey.includes('+');
          });
          return {
            range: r.range,
            label: priceRange?.label || r.range,
            count: parseInt(r.count)
          };
        })
      }
    };
  } catch (error) {
    console.error('Facets error:', error);
    throw error;
  }
}

/**
 * Log search query for analytics
 * @param {string} searchQuery - Search query
 * @param {number} resultsCount - Number of results found
 * @param {string} userId - User ID (optional)
 */
async function logSearchQuery(searchQuery, resultsCount, userId = null) {
  try {
    // Optional: Create search_logs table if it doesn't exist
    await query(`
      CREATE TABLE IF NOT EXISTS search_logs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        query TEXT NOT NULL,
        results_count INTEGER,
        user_id UUID REFERENCES users(id),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await query(
      `INSERT INTO search_logs (query, results_count, user_id)
       VALUES ($1, $2, $3)`,
      [searchQuery, resultsCount, userId]
    );
  } catch (error) {
    // Don't throw - logging errors shouldn't break search
    console.warn('Search logging error:', error.message);
  }
}

/**
 * Get trending searches
 * @param {number} days - Number of days to look back
 * @param {number} limit - Number of results
 */
async function getTrendingSearches(days = 7, limit = 10) {
  try {
    const result = await query(
      `SELECT query, COUNT(*) as frequency, AVG(results_count) as avg_results
       FROM search_logs
       WHERE created_at > NOW() - INTERVAL '${days} days'
       AND results_count > 0
       GROUP BY query
       ORDER BY frequency DESC
       LIMIT $1`,
      [limit]
    );

    return {
      success: true,
      trending: result.rows.map(r => ({
        query: r.query,
        frequency: parseInt(r.frequency),
        avgResults: Math.round(r.avg_results)
      }))
    };
  } catch (error) {
    console.error('Trending searches error:', error);
    return { success: true, trending: [] };
  }
}

module.exports = {
  initializeSearchIndices,
  searchProducts,
  getSearchSuggestions,
  getSearchFacets,
  logSearchQuery,
  getTrendingSearches
};
