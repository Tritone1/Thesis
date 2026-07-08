const { query, getClient } = require('../config/database');

/**
 * Initialize promotions schema
 */
async function initializePromotionsSchema() {
  try {
    // Create promotions table
    await query(`
      CREATE TABLE IF NOT EXISTS promotions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        name VARCHAR(200) NOT NULL,
        description TEXT,
        promotion_type VARCHAR(50) NOT NULL CHECK (promotion_type IN ('buy_x_get_y', 'volume_discount', 'category_discount')),
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
        
        -- Buy X Get Y specific fields
        minimum_quantity INTEGER,
        free_quantity INTEGER,
        free_product_id UUID REFERENCES products(id) ON DELETE CASCADE,
        minimum_amount DECIMAL(10, 2),
        max_uses_per_customer INTEGER,
        
        -- General promotion fields
        code VARCHAR(100) UNIQUE,
        discount_type VARCHAR(20) CHECK (discount_type IN ('percentage', 'fixed', 'free_item')),
        discount_value DECIMAL(10, 2),
        applicable_categories UUID[],
        excluded_products UUID[],
        
        -- Date range
        start_date TIMESTAMP WITH TIME ZONE,
        end_date TIMESTAMP WITH TIME ZONE,
        
        -- Tracking
        usage_count INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create promotion usage table
    await query(`
      CREATE TABLE IF NOT EXISTS promotion_usage (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        promotion_id UUID NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
        customer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
        discount_amount DECIMAL(10, 2),
        used_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create indexes
    await query(`CREATE INDEX IF NOT EXISTS idx_promotions_status ON promotions(status);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_promotions_code ON promotions(code);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_promotions_dates ON promotions(start_date, end_date);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_promotion_usage_promotion ON promotion_usage(promotion_id);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_promotion_usage_customer ON promotion_usage(customer_id);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_promotion_usage_order ON promotion_usage(order_id);`);

    console.log('✅ Promotions schema initialized');
  } catch (error) {
    console.error('❌ Failed to initialize promotions schema:', error.message);
  }
}

/**
 * Get all active promotions
 */
async function getActivePromotions() {
  try {
    const result = await query(
      `SELECT * FROM promotions 
       WHERE status = 'active' 
       AND (start_date IS NULL OR start_date <= NOW())
       AND (end_date IS NULL OR end_date >= NOW())
       ORDER BY created_at DESC`
    );
    return result.rows;
  } catch (error) {
    console.error('Error fetching active promotions:', error);
    throw error;
  }
}

/**
 * Get promotion by code
 */
async function getPromotionByCode(code) {
  try {
    const result = await query(
      `SELECT * FROM promotions 
       WHERE code = $1 
       AND status = 'active'
       AND (start_date IS NULL OR start_date <= NOW())
       AND (end_date IS NULL OR end_date >= NOW())`,
      [code]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching promotion by code:', error);
    throw error;
  }
}

/**
 * Get Buy X Get Y promotions (for a specific product)
 */
async function getBuyXGetYPromotions(cartItems = []) {
  try {
    // Get all active Buy X Get Y promotions
    const result = await query(
      `SELECT * FROM promotions 
       WHERE promotion_type = 'buy_x_get_y'
       AND status = 'active'
       AND (start_date IS NULL OR start_date <= NOW())
       AND (end_date IS NULL OR end_date >= NOW())
       ORDER BY created_at DESC`
    );

    const promotions = result.rows;

    // Filter applicable promotions based on cart
    const applicablePromotions = [];
    
    for (const promo of promotions) {
      let qualifies = false;

      // Check quantity-based requirement
      if (promo.minimum_quantity) {
        const totalQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);
        if (totalQuantity >= promo.minimum_quantity) {
          qualifies = true;
        }
      }

      // Check amount-based requirement
      if (promo.minimum_amount && !qualifies) {
        const cartTotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        if (cartTotal >= promo.minimum_amount) {
          qualifies = true;
        }
      }

      if (qualifies) {
        applicablePromotions.push(promo);
      }
    }

    return applicablePromotions;
  } catch (error) {
    console.error('Error fetching Buy X Get Y promotions:', error);
    throw error;
  }
}

/**
 * Create a promotion
 */
async function createPromotion(promotionData) {
  try {
    const {
      name,
      description,
      promotionType,
      minimumQuantity,
      freeQuantity,
      freeProductId,
      minimumAmount,
      maxUsesPerCustomer,
      code,
      discountType,
      discountValue,
      applicableCategories,
      excludedProducts,
      startDate,
      endDate
    } = promotionData;

    const result = await query(
      `INSERT INTO promotions (
        name, description, promotion_type, minimum_quantity, free_quantity,
        free_product_id, minimum_amount, max_uses_per_customer, code,
        discount_type, discount_value, applicable_categories, excluded_products,
        start_date, end_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       RETURNING *`,
      [
        name, description, promotionType, minimumQuantity, freeQuantity,
        freeProductId, minimumAmount, maxUsesPerCustomer, code?.toUpperCase(),
        discountType, discountValue, applicableCategories, excludedProducts,
        startDate, endDate
      ]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Promotion created successfully'
    };
  } catch (error) {
    console.error('Error creating promotion:', error);
    throw error;
  }
}

/**
 * Update a promotion
 */
async function updatePromotion(promotionId, updates) {
  try {
    const {
      name,
      description,
      status,
      minimumQuantity,
      freeQuantity,
      minimumAmount,
      discountValue,
      endDate
    } = updates;

    const result = await query(
      `UPDATE promotions 
       SET name = COALESCE($2, name),
           description = COALESCE($3, description),
           status = COALESCE($4, status),
           minimum_quantity = COALESCE($5, minimum_quantity),
           free_quantity = COALESCE($6, free_quantity),
           minimum_amount = COALESCE($7, minimum_amount),
           discount_value = COALESCE($8, discount_value),
           end_date = COALESCE($9, end_date),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        promotionId, name, description, status, minimumQuantity,
        freeQuantity, minimumAmount, discountValue, endDate
      ]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Promotion updated successfully'
    };
  } catch (error) {
    console.error('Error updating promotion:', error);
    throw error;
  }
}

/**
 * Apply promotion and track usage
 */
async function applyPromotion(promotionId, customerId, orderId, discountAmount) {
  try {
    // Check customer usage limit
    if (true) { // Get the promotion first
      const promoResult = await query('SELECT * FROM promotions WHERE id = $1', [promotionId]);
      const promo = promoResult.rows[0];

      if (promo.max_uses_per_customer) {
        const usageResult = await query(
          `SELECT COUNT(*) as count FROM promotion_usage 
           WHERE promotion_id = $1 AND customer_id = $2`,
          [promotionId, customerId]
        );

        if (parseInt(usageResult.rows[0].count) >= promo.max_uses_per_customer) {
          return {
            success: false,
            message: 'You have reached the maximum usage limit for this promotion'
          };
        }
      }
    }

    // Record usage
    const result = await query(
      `INSERT INTO promotion_usage (promotion_id, customer_id, order_id, discount_amount)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [promotionId, customerId, orderId, discountAmount]
    );

    // Increment usage count
    await query(
      `UPDATE promotions SET usage_count = usage_count + 1 WHERE id = $1`,
      [promotionId]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Promotion applied successfully'
    };
  } catch (error) {
    console.error('Error applying promotion:', error);
    throw error;
  }
}

/**
 * Get promotion by ID
 */
async function getPromotionById(promotionId) {
  try {
    const result = await query(
      'SELECT * FROM promotions WHERE id = $1',
      [promotionId]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching promotion:', error);
    throw error;
  }
}

/**
 * Get volume discount promotions (quantity-based tiered discounts)
 */
async function getVolumeDiscountPromotions(cartItems = []) {
  try {
    const result = await query(
      `SELECT * FROM promotions 
       WHERE promotion_type = 'volume_discount'
       AND status = 'active'
       AND (start_date IS NULL OR start_date <= NOW())
       AND (end_date IS NULL OR end_date >= NOW())
       ORDER BY minimum_quantity DESC`
    );

    const promotions = result.rows;
    const totalQuantity = cartItems.reduce((sum, item) => sum + item.quantity, 0);

    // Filter promotions based on cart quantity
    const applicablePromotions = promotions.filter(promo => {
      return promo.minimum_quantity && totalQuantity >= promo.minimum_quantity;
    });

    // Return highest tier applicable
    return applicablePromotions.length > 0 ? [applicablePromotions[0]] : [];
  } catch (error) {
    console.error('Error fetching volume discounts:', error);
    throw error;
  }
}

/**
 * Get category discount promotions
 */
async function getCategoryDiscountPromotions(cartItems = []) {
  try {
    const result = await query(
      `SELECT * FROM promotions 
       WHERE promotion_type = 'category_discount'
       AND status = 'active'
       AND (start_date IS NULL OR start_date <= NOW())
       AND (end_date IS NULL OR end_date >= NOW())
       ORDER BY created_at DESC`
    );

    const promotions = result.rows;

    // Filter promotions based on applicable categories
    const applicablePromotions = promotions.filter(promo => {
      if (!promo.applicable_categories || promo.applicable_categories.length === 0) {
        return false;
      }

      // Check if any cart item is in applicable categories
      return cartItems.some(item => {
        return item.categoryId && promo.applicable_categories.includes(item.categoryId);
      });
    });

    return applicablePromotions;
  } catch (error) {
    console.error('Error fetching category discounts:', error);
    throw error;
  }
}

/**
 * Calculate volume discount for cart
 */
function calculateVolumeDiscount(promo, cartTotal, cartQuantity) {
  if (!promo || promo.promotion_type !== 'volume_discount') {
    return 0;
  }

  if (promo.minimum_quantity && cartQuantity < promo.minimum_quantity) {
    return 0;
  }

  let discount = 0;
  if (promo.discount_type === 'percentage') {
    discount = (cartTotal * promo.discount_value) / 100;
  } else if (promo.discount_type === 'fixed') {
    discount = promo.discount_value;
  }

  return discount;
}

/**
 * Calculate category discount for cart
 */
function calculateCategoryDiscount(promo, cartItems) {
  if (!promo || promo.promotion_type !== 'category_discount') {
    return 0;
  }

  if (!promo.applicable_categories || promo.applicable_categories.length === 0) {
    return 0;
  }

  // Calculate total for items in applicable categories
  const categoryTotal = cartItems
    .filter(item => item.categoryId && promo.applicable_categories.includes(item.categoryId))
    .reduce((sum, item) => sum + (item.price * item.quantity), 0);

  let discount = 0;
  if (promo.discount_type === 'percentage') {
    discount = (categoryTotal * promo.discount_value) / 100;
  } else if (promo.discount_type === 'fixed') {
    discount = promo.discount_value;
  }

  return discount;
}

module.exports = {
  initializePromotionsSchema,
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
};
