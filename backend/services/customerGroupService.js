const { query } = require('../config/database');

/**
 * Initialize customer groups schema
 */
async function initializeCustomerGroupsSchema() {
  try {
    // Tables creation handled via migration script
    console.log('✅ Customer groups schema available');
  } catch (error) {
    console.error('❌ Failed to initialize customer groups schema:', error.message);
  }
}

/**
 * Get all customer groups
 */
async function getCustomerGroups(activeOnly = true) {
  try {
    let query_text = 'SELECT * FROM customer_groups';
    if (activeOnly) {
      query_text += ' WHERE is_active = true';
    }
    query_text += ' ORDER BY tier_level ASC';

    const result = await query(query_text);
    return result.rows;
  } catch (error) {
    console.error('Error fetching customer groups:', error);
    throw error;
  }
}

/**
 * Get customer group by ID
 */
async function getCustomerGroupById(groupId) {
  try {
    const result = await query(
      `SELECT * FROM customer_groups WHERE id = $1`,
      [groupId]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching customer group:', error);
    throw error;
  }
}

/**
 * Create a new customer group
 */
async function createCustomerGroup(name, description, discountPercentage, minAnnualPurchase, tierLevel) {
  try {
    const result = await query(
      `INSERT INTO customer_groups (name, description, discount_percentage, min_annual_purchase, tier_level, is_active)
       VALUES ($1, $2, $3, $4, $5, true)
       RETURNING *`,
      [name, description, discountPercentage, minAnnualPurchase || 0, tierLevel || 1]
    );

    return {
      success: true,
      data: result.rows[0],
      message: `Customer group "${name}" created successfully`
    };
  } catch (error) {
    console.error('Error creating customer group:', error);
    throw error;
  }
}

/**
 * Update customer group
 */
async function updateCustomerGroup(groupId, name, description, discountPercentage, minAnnualPurchase) {
  try {
    const result = await query(
      `UPDATE customer_groups 
       SET name = $2, description = $3, discount_percentage = $4, min_annual_purchase = $5
       WHERE id = $1
       RETURNING *`,
      [groupId, name, description, discountPercentage, minAnnualPurchase]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Customer group updated successfully'
    };
  } catch (error) {
    console.error('Error updating customer group:', error);
    throw error;
  }
}

/**
 * Delete customer group
 */
async function deleteCustomerGroup(groupId) {
  try {
    const result = await query(
      `DELETE FROM customer_groups WHERE id = $1 RETURNING id`,
      [groupId]
    );

    return {
      success: result.rows.length > 0,
      message: result.rows.length > 0 ? 'Customer group deleted successfully' : 'Group not found'
    };
  } catch (error) {
    console.error('Error deleting customer group:', error);
    throw error;
  }
}

/**
 * Add user to customer group
 */
async function addUserToGroup(userId, groupId) {
  try {
    // Check if already a member
    const existing = await query(
      `SELECT id FROM customer_group_members WHERE user_id = $1 AND group_id = $2`,
      [userId, groupId]
    );

    if (existing.rows.length > 0) {
      return {
        success: false,
        message: 'User is already a member of this group'
      };
    }

    const result = await query(
      `INSERT INTO customer_group_members (user_id, group_id, annual_purchase_amount, is_active)
       VALUES ($1, $2, 0, true)
       RETURNING *`,
      [userId, groupId]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'User added to group successfully'
    };
  } catch (error) {
    console.error('Error adding user to group:', error);
    throw error;
  }
}

/**
 * Remove user from customer group
 */
async function removeUserFromGroup(userId, groupId) {
  try {
    const result = await query(
      `DELETE FROM customer_group_members 
       WHERE user_id = $1 AND group_id = $2
       RETURNING id`,
      [userId, groupId]
    );

    return {
      success: result.rows.length > 0,
      message: result.rows.length > 0 ? 'User removed from group' : 'Membership not found'
    };
  } catch (error) {
    console.error('Error removing user from group:', error);
    throw error;
  }
}

/**
 * Get user's customer groups
 */
async function getUserGroups(userId, activeOnly = true) {
  try {
    let query_text = `
      SELECT cg.*, cgm.annual_purchase_amount, cgm.joined_at
      FROM customer_groups cg
      JOIN customer_group_members cgm ON cg.id = cgm.group_id
      WHERE cgm.user_id = $1
    `;
    if (activeOnly) {
      query_text += ' AND cg.is_active = true AND cgm.is_active = true';
    }
    query_text += ' ORDER BY cg.tier_level ASC';

    const result = await query(query_text, [userId]);
    return result.rows;
  } catch (error) {
    console.error('Error fetching user groups:', error);
    throw error;
  }
}

/**
 * Get group members with their annual purchase amounts
 */
async function getGroupMembers(groupId) {
  try {
    const result = await query(
      `SELECT cgm.*, u.first_name, u.last_name, u.email
       FROM customer_group_members cgm
       JOIN users u ON cgm.user_id = u.id
       WHERE cgm.group_id = $1 AND cgm.is_active = true
       ORDER BY cgm.annual_purchase_amount DESC`,
      [groupId]
    );

    return result.rows;
  } catch (error) {
    console.error('Error fetching group members:', error);
    throw error;
  }
}

/**
 * Update customer annual purchase amount
 */
async function updateAnnualPurchaseAmount(userId, groupId, amount) {
  try {
    const result = await query(
      `UPDATE customer_group_members 
       SET annual_purchase_amount = annual_purchase_amount + $3
       WHERE user_id = $1 AND group_id = $2
       RETURNING *`,
      [userId, groupId, amount]
    );

    return result.rows[0] || null;
  } catch (error) {
    console.error('Error updating annual purchase amount:', error);
    throw error;
  }
}

/**
 * Get pricing rule for a specific product and group
 */
async function getGroupProductPricing(groupId, productId, quantity = 1) {
  try {
    const result = await query(
      `SELECT * FROM group_pricing_rules
       WHERE group_id = $1 AND product_id = $2 
       AND is_active = true
       AND min_quantity <= $3
       AND (max_quantity IS NULL OR max_quantity >= $3)
       AND (valid_from IS NULL OR valid_from <= NOW())
       AND (valid_until IS NULL OR valid_until > NOW())
       ORDER BY min_quantity DESC
       LIMIT 1`,
      [groupId, productId, quantity]
    );

    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching group product pricing:', error);
    throw error;
  }
}

/**
 * Create group pricing rule
 */
async function createGroupPricingRule(groupId, productId, salePrice, discountPercentage, minQuantity, maxQuantity) {
  try {
    const result = await query(
      `INSERT INTO group_pricing_rules (group_id, product_id, sale_price, discount_percentage, min_quantity, max_quantity, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       RETURNING *`,
      [groupId, productId, salePrice, discountPercentage, minQuantity || 1, maxQuantity]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Group pricing rule created successfully'
    };
  } catch (error) {
    console.error('Error creating group pricing rule:', error);
    throw error;
  }
}

/**
 * Get all pricing rules for a group
 */
async function getGroupPricingRules(groupId, activeOnly = true) {
  try {
    let query_text = `
      SELECT gpr.*, p.name as product_name, p.price, p.sale_price
      FROM group_pricing_rules gpr
      JOIN products p ON gpr.product_id = p.id
      WHERE gpr.group_id = $1
    `;
    if (activeOnly) {
      query_text += ' AND gpr.is_active = true';
    }
    query_text += ' ORDER BY gpr.min_quantity ASC';

    const result = await query(query_text, [groupId]);
    return result.rows;
  } catch (error) {
    console.error('Error fetching group pricing rules:', error);
    throw error;
  }
}

/**
 * Delete pricing rule
 */
async function deleteGroupPricingRule(ruleId) {
  try {
    const result = await query(
      `DELETE FROM group_pricing_rules WHERE id = $1 RETURNING id`,
      [ruleId]
    );

    return {
      success: result.rows.length > 0,
      message: 'Pricing rule deleted successfully'
    };
  } catch (error) {
    console.error('Error deleting pricing rule:', error);
    throw error;
  }
}

/**
 * Create group benefit
 */
async function createGroupBenefit(groupId, benefitType, benefitValue, description) {
  try {
    const result = await query(
      `INSERT INTO group_benefits (group_id, benefit_type, benefit_value, description, is_active)
       VALUES ($1, $2, $3, $4, true)
       RETURNING *`,
      [groupId, benefitType, benefitValue, description]
    );

    return {
      success: true,
      data: result.rows[0],
      message: 'Group benefit created successfully'
    };
  } catch (error) {
    console.error('Error creating group benefit:', error);
    throw error;
  }
}

/**
 * Get group benefits
 */
async function getGroupBenefits(groupId) {
  try {
    const result = await query(
      `SELECT * FROM group_benefits 
       WHERE group_id = $1 AND is_active = true
       ORDER BY benefit_type ASC`,
      [groupId]
    );

    return result.rows;
  } catch (error) {
    console.error('Error fetching group benefits:', error);
    throw error;
  }
}

/**
 * Get user's effective price for a product (considering group membership)
 */
async function getUserProductPrice(userId, productId, quantity = 1) {
  try {
    // Get regular product price
    const productResult = await query(
      `SELECT price, sale_price FROM products WHERE id = $1`,
      [productId]
    );

    if (productResult.rows.length === 0) {
      return { price: null, message: 'Product not found' };
    }

    const product = productResult.rows[0];
    let effectivePrice = product.sale_price || product.price;

    // Get user's groups
    const userGroups = await getUserGroups(userId);

    // Find best pricing rule across all groups
    let bestDiscount = 0;
    for (const group of userGroups) {
      const pricing = await getGroupProductPricing(group.id, productId, quantity);
      if (pricing) {
        const discount = pricing.discount_percentage || 0;
        if (discount > bestDiscount) {
          bestDiscount = discount;
          if (pricing.sale_price) {
            effectivePrice = pricing.sale_price;
          }
        }
      }
    }

    return {
      regularPrice: product.price,
      salePrice: product.sale_price,
      effectivePrice,
      discount: bestDiscount,
      savings: ((product.price - effectivePrice) / product.price * 100).toFixed(2)
    };
  } catch (error) {
    console.error('Error calculating user product price:', error);
    throw error;
  }
}

/**
 * Get customer group statistics
 */
async function getCustomerGroupStats() {
  try {
    const result = await query(`
      SELECT 
        cg.id,
        cg.name,
        cg.tier_level,
        COUNT(DISTINCT cgm.user_id) as member_count,
        COALESCE(SUM(cgm.annual_purchase_amount), 0) as total_annual_purchases,
        AVG(cgm.annual_purchase_amount) as avg_customer_value,
        cg.discount_percentage
      FROM customer_groups cg
      LEFT JOIN customer_group_members cgm ON cg.id = cgm.group_id AND cgm.is_active = true
      WHERE cg.is_active = true
      GROUP BY cg.id, cg.name, cg.tier_level, cg.discount_percentage
      ORDER BY cg.tier_level ASC
    `);

    return result.rows;
  } catch (error) {
    console.error('Error fetching customer group stats:', error);
    throw error;
  }
}

module.exports = {
  initializeCustomerGroupsSchema,
  getCustomerGroups,
  getCustomerGroupById,
  createCustomerGroup,
  updateCustomerGroup,
  deleteCustomerGroup,
  addUserToGroup,
  removeUserFromGroup,
  getUserGroups,
  getGroupMembers,
  updateAnnualPurchaseAmount,
  getGroupProductPricing,
  createGroupPricingRule,
  getGroupPricingRules,
  deleteGroupPricingRule,
  createGroupBenefit,
  getGroupBenefits,
  getUserProductPrice,
  getCustomerGroupStats
};
