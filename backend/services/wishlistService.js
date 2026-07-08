/**
 * Wishlist Service
 * Handles all wishlist operations including add, remove, fetch, and management
 */

const { query } = require('../config/database');

/**
 * Initialize wishlist tables and schema
 */
async function initializeWishlistSchema() {
  try {
    // Create wishlists table if it doesn't exist
    await query(`
      CREATE TABLE IF NOT EXISTS wishlists (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create wishlist_items table if it doesn't exist
    await query(`
      CREATE TABLE IF NOT EXISTS wishlist_items (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        wishlist_id UUID NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
        product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
        added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        notes TEXT,
        UNIQUE(wishlist_id, product_id)
      )
    `);

    // Create indexes
    await query(`CREATE INDEX IF NOT EXISTS idx_wishlists_user_id ON wishlists(user_id)`);
    await query(`CREATE INDEX IF NOT EXISTS idx_wishlist_items_wishlist_id ON wishlist_items(wishlist_id)`);
    await query(`CREATE INDEX IF NOT EXISTS idx_wishlist_items_product_id ON wishlist_items(product_id)`);

    console.log('✅ Wishlist schema initialized successfully');
    return true;
  } catch (error) {
    console.error('Error initializing wishlist schema:', error);
    throw error;
  }
}

/**
 * Get or create wishlist for user
 * @param {string} userId - User ID
 * @returns {Object} Wishlist object
 */
async function getOrCreateWishlist(userId) {
  try {
    // Check if wishlist exists
    const result = await query('SELECT id FROM wishlists WHERE user_id = $1', [userId]);
    
    if (result.rows.length > 0) {
      return { id: result.rows[0].id, success: true };
    }

    // Create new wishlist if doesn't exist
    const newWishlist = await query(
      `INSERT INTO wishlists (user_id) 
       VALUES ($1) 
       RETURNING id, created_at`,
      [userId]
    );

    return {
      id: newWishlist.rows[0].id,
      created_at: newWishlist.rows[0].created_at,
      success: true
    };
  } catch (error) {
    console.error('Error getting/creating wishlist:', error);
    throw error;
  }
}

/**
 * Add product to wishlist
 * @param {string} userId - User ID
 * @param {string} productId - Product ID
 * @param {string} notes - Optional notes
 * @returns {Object} Result with wishlist item
 */
async function addToWishlist(userId, productId, notes = null) {
  try {
    // Get or create wishlist
    const wishlist = await getOrCreateWishlist(userId);

    // Add item to wishlist
    const result = await query(
      `INSERT INTO wishlist_items (wishlist_id, product_id, notes)
       VALUES ($1, $2, $3)
       ON CONFLICT (wishlist_id, product_id) DO UPDATE 
       SET notes = $3, added_at = CURRENT_TIMESTAMP
       RETURNING id, added_at`,
      [wishlist.id, productId, notes]
    );

    return {
      success: true,
      itemId: result.rows[0].id,
      added_at: result.rows[0].added_at,
      message: 'Product added to wishlist'
    };
  } catch (error) {
    console.error('Error adding to wishlist:', error);
    throw error;
  }
}

/**
 * Remove product from wishlist
 * @param {string} userId - User ID
 * @param {string} productId - Product ID
 * @returns {Object} Result
 */
async function removeFromWishlist(userId, productId) {
  try {
    const wishlistResult = await query(
      'SELECT id FROM wishlists WHERE user_id = $1',
      [userId]
    );

    if (wishlistResult.rows.length === 0) {
      return { success: false, message: 'Wishlist not found' };
    }

    const wishlistId = wishlistResult.rows[0].id;

    await query(
      'DELETE FROM wishlist_items WHERE wishlist_id = $1 AND product_id = $2',
      [wishlistId, productId]
    );

    return {
      success: true,
      message: 'Product removed from wishlist'
    };
  } catch (error) {
    console.error('Error removing from wishlist:', error);
    throw error;
  }
}

/**
 * Get all wishlist items for user
 * @param {string} userId - User ID
 * @param {number} page - Page number
 * @param {number} limit - Items per page
 * @returns {Object} Wishlist items with pagination
 */
async function getWishlistItems(userId, page = 1, limit = 12) {
  try {
    const offset = (page - 1) * limit;

    // Get wishlist
    const wishlistResult = await query(
      'SELECT id FROM wishlists WHERE user_id = $1',
      [userId]
    );

    if (wishlistResult.rows.length === 0) {
      return {
        success: true,
        data: [],
        pagination: { page, limit, total: 0 }
      };
    }

    const wishlistId = wishlistResult.rows[0].id;

    // Get count
    const countResult = await query(
      `SELECT COUNT(*) as total FROM wishlist_items WHERE wishlist_id = $1`,
      [wishlistId]
    );

    // Get items with product details, include primary image and seller info
    const itemsResult = await query(
      `SELECT 
        wi.id as id,
        wi.product_id,
        wi.added_at,
        wi.notes,
        p.name,
        p.price,
        p.sale_price,
        p.description,
        p.short_description,
        p.sku,
        p.in_stock,
        p.featured,
        p.created_at,
        pi.image_url,
        u.first_name as seller_first_name,
        u.last_name as seller_last_name,
        sp.store_name
       FROM wishlist_items wi
       JOIN products p ON wi.product_id = p.id
       -- pick the primary image when available, otherwise pick the first image for the product
       LEFT JOIN LATERAL (
         SELECT image_url
         FROM product_images
         WHERE product_id = p.id
         ORDER BY (CASE WHEN is_primary THEN 0 ELSE 1 END), COALESCE(sort_order, 0)
         LIMIT 1
       ) pi ON true
       LEFT JOIN users u ON p.seller_id = u.id
       LEFT JOIN seller_profiles sp ON u.id = sp.seller_id
       WHERE wi.wishlist_id = $1
       ORDER BY wi.added_at DESC
       LIMIT $2 OFFSET $3`,
      [wishlistId, limit, offset]
    );

    return {
      success: true,
      data: itemsResult.rows,
      pagination: {
        page,
        limit,
        total: parseInt(countResult.rows[0].total),
        pages: Math.ceil(parseInt(countResult.rows[0].total) / limit)
      }
    };
  } catch (error) {
    console.error('Error getting wishlist items:', error);
    throw error;
  }
}

/**
 * Check if product is in wishlist
 * @param {string} userId - User ID
 * @param {string} productId - Product ID
 * @returns {boolean} True if product in wishlist
 */
async function isInWishlist(userId, productId) {
  try {
    const result = await query(
      `SELECT EXISTS(
        SELECT 1 FROM wishlist_items wi
        JOIN wishlists w ON wi.wishlist_id = w.id
        WHERE w.user_id = $1 AND wi.product_id = $2
      ) as exists`,
      [userId, productId]
    );

    return result.rows[0].exists;
  } catch (error) {
    console.error('Error checking wishlist:', error);
    throw error;
  }
}

/**
 * Get wishlist count for user
 * @param {string} userId - User ID
 * @returns {number} Number of items in wishlist
 */
async function getWishlistCount(userId) {
  try {
    const result = await query(
      `SELECT COUNT(*) as count FROM wishlist_items wi
       JOIN wishlists w ON wi.wishlist_id = w.id
       WHERE w.user_id = $1`,
      [userId]
    );

    return parseInt(result.rows[0].count);
  } catch (error) {
    console.error('Error getting wishlist count:', error);
    throw error;
  }
}

/**
 * Clear entire wishlist
 * @param {string} userId - User ID
 * @returns {Object} Result
 */
async function clearWishlist(userId) {
  try {
    const wishlistResult = await query(
      'SELECT id FROM wishlists WHERE user_id = $1',
      [userId]
    );

    if (wishlistResult.rows.length === 0) {
      return { success: false, message: 'Wishlist not found' };
    }

    await query(
      'DELETE FROM wishlist_items WHERE wishlist_id = $1',
      [wishlistResult.rows[0].id]
    );

    return {
      success: true,
      message: 'Wishlist cleared'
    };
  } catch (error) {
    console.error('Error clearing wishlist:', error);
    throw error;
  }
}

/**
 * Update wishlist item notes
 * @param {string} userId - User ID
 * @param {string} productId - Product ID
 * @param {string} notes - New notes
 * @returns {Object} Result
 */
async function updateWishlistItemNotes(userId, productId, notes) {
  try {
    const wishlistResult = await query(
      'SELECT id FROM wishlists WHERE user_id = $1',
      [userId]
    );

    if (wishlistResult.rows.length === 0) {
      return { success: false, message: 'Wishlist not found' };
    }

    const result = await query(
      `UPDATE wishlist_items 
       SET notes = $3
       WHERE wishlist_id = $1 AND product_id = $2
       RETURNING id, notes`,
      [wishlistResult.rows[0].id, productId, notes]
    );

    if (result.rows.length === 0) {
      return { success: false, message: 'Item not found in wishlist' };
    }

    return {
      success: true,
      message: 'Notes updated',
      itemId: result.rows[0].id
    };
  } catch (error) {
    console.error('Error updating wishlist item:', error);
    throw error;
  }
}

module.exports = {
  initializeWishlistSchema,
  getOrCreateWishlist,
  addToWishlist,
  removeFromWishlist,
  getWishlistItems,
  isInWishlist,
  getWishlistCount,
  clearWishlist,
  updateWishlistItemNotes
};
