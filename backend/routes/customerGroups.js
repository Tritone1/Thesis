const express = require('express');
const router = express.Router();
const {
  getCustomerGroups,
  getCustomerGroupById,
  createCustomerGroup,
  updateCustomerGroup,
  deleteCustomerGroup,
  addUserToGroup,
  removeUserFromGroup,
  getUserGroups,
  getGroupMembers,
  getGroupProductPricing,
  createGroupPricingRule,
  getGroupPricingRules,
  deleteGroupPricingRule,
  createGroupBenefit,
  getGroupBenefits,
  getUserProductPrice,
  getCustomerGroupStats
} = require('../services/customerGroupService');

const { authMiddleware, adminMiddleware } = require('../middleware/auth');

/**
 * Get customer group statistics (admin only)
 * MUST come before /:groupId routes to avoid conflicts
 */
router.get('/admin/stats', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const stats = await getCustomerGroupStats();
    res.json({
      success: true,
      data: stats,
      message: 'Customer group statistics retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching statistics',
      error: error.message
    });
  }
});

/**
 * Get user's customer groups
 */
router.get('/my-groups/all', authMiddleware, async (req, res) => {
  try {
    const groups = await getUserGroups(req.user.userId);
    res.json({
      success: true,
      data: groups,
      message: 'User groups retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching user groups',
      error: error.message
    });
  }
});

/**
 * Get all customer groups (public)
 */
router.get('/', async (req, res) => {
  try {
    const groups = await getCustomerGroups();
    res.json({
      success: true,
      data: groups,
      message: 'Customer groups retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching customer groups',
      error: error.message
    });
  }
});

/**
 * Get customer group by ID (public)
 */
router.get('/:groupId', async (req, res) => {
  try {
    const group = await getCustomerGroupById(req.params.groupId);
    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Customer group not found'
      });
    }

    const benefits = await getGroupBenefits(req.params.groupId);
    
    res.json({
      success: true,
      data: { ...group, benefits },
      message: 'Customer group retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching customer group',
      error: error.message
    });
  }
});

/**
 * Create new customer group (admin only)
 */
router.post('/', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { name, description, discountPercentage, minAnnualPurchase, tierLevel } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Group name is required'
      });
    }

    const result = await createCustomerGroup(name, description, discountPercentage, minAnnualPurchase, tierLevel);
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating customer group',
      error: error.message
    });
  }
});

/**
 * Update customer group (admin only)
 */
router.put('/:groupId', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { name, description, discountPercentage, minAnnualPurchase } = req.body;
    const result = await updateCustomerGroup(req.params.groupId, name, description, discountPercentage, minAnnualPurchase);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating customer group',
      error: error.message
    });
  }
});

/**
 * Delete customer group (admin only)
 */
router.delete('/:groupId', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const result = await deleteCustomerGroup(req.params.groupId);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting customer group',
      error: error.message
    });
  }
});

/**
 * Add user to customer group (admin only)
 */
router.post('/:groupId/members', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { userId } = req.body;
    
    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    const result = await addUserToGroup(userId, req.params.groupId);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error adding user to group',
      error: error.message
    });
  }
});

/**
 * Remove user from customer group (admin only)
 */
router.delete('/:groupId/members/:userId', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const result = await removeUserFromGroup(req.params.userId, req.params.groupId);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error removing user from group',
      error: error.message
    });
  }
});

/**
 * Get group members (admin only)
 */
router.get('/:groupId/members', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const members = await getGroupMembers(req.params.groupId);
    res.json({
      success: true,
      data: members,
      message: 'Group members retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching group members',
      error: error.message
    });
  }
});

/**
 * Get group pricing rules
 */
router.get('/:groupId/pricing-rules', async (req, res) => {
  try {
    const rules = await getGroupPricingRules(req.params.groupId);
    res.json({
      success: true,
      data: rules,
      message: 'Group pricing rules retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching pricing rules',
      error: error.message
    });
  }
});

/**
 * Create group pricing rule (admin only)
 */
router.post('/:groupId/pricing-rules', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { productId, salePrice, discountPercentage, minQuantity, maxQuantity } = req.body;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required'
      });
    }

    const result = await createGroupPricingRule(
      req.params.groupId,
      productId,
      salePrice,
      discountPercentage,
      minQuantity,
      maxQuantity
    );
    
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating pricing rule',
      error: error.message
    });
  }
});

/**
 * Delete group pricing rule (admin only)
 */
router.delete('/pricing-rules/:ruleId', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const result = await deleteGroupPricingRule(req.params.ruleId);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting pricing rule',
      error: error.message
    });
  }
});

/**
 * Create group benefit (admin only)
 */
router.post('/:groupId/benefits', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { benefitType, benefitValue, description } = req.body;

    if (!benefitType) {
      return res.status(400).json({
        success: false,
        message: 'Benefit type is required'
      });
    }

    const result = await createGroupBenefit(req.params.groupId, benefitType, benefitValue, description);
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error creating benefit',
      error: error.message
    });
  }
});

/**
 * Get group benefits
 */
router.get('/:groupId/benefits', async (req, res) => {
  try {
    const benefits = await getGroupBenefits(req.params.groupId);
    res.json({
      success: true,
      data: benefits,
      message: 'Group benefits retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching benefits',
      error: error.message
    });
  }
});

/**
 * Get user's effective price for a product
 */
router.get('/product/:productId/user-price', authMiddleware, async (req, res) => {
  try {
    const quantity = parseInt(req.query.quantity) || 1;
    const pricing = await getUserProductPrice(req.user.userId, req.params.productId, quantity);
    
    res.json({
      success: true,
      data: pricing,
      message: 'User pricing retrieved successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching user pricing',
      error: error.message
    });
  }
});

module.exports = router;
