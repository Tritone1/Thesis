const express = require('express');
const { body, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authMiddleware, optionalAuthMiddleware } = require('../middleware/auth');

const router = express.Router();

// Get user's cart
router.get('/', authMiddleware, async (req, res) => {
  try {
    const result = await query(`
      SELECT 
        ci.id, ci.quantity, ci.created_at, ci.updated_at,
        p.id as product_id, p.name, p.slug, p.price, p.sale_price, 
        p.stock_quantity, p.in_stock,
        pi.image_url as product_image
      FROM cart_items ci
      JOIN products p ON ci.product_id = p.id
      LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
      WHERE ci.user_id = $1 AND p.status = 'published'
      ORDER BY ci.created_at DESC
    `, [req.user.userId]);

    const cartItems = result.rows;
    
    // Calculate totals
    let subtotal = 0;
    const processedItems = cartItems.map(item => {
      const price = item.sale_price || item.price;
      const itemTotal = price * item.quantity;
      subtotal += itemTotal;
      
      return {
        id: item.id,
        quantity: item.quantity,
        createdAt: item.created_at,
        updatedAt: item.updated_at,
        product: {
          id: item.product_id,
          name: item.name,
          slug: item.slug,
          price: item.price,
          salePrice: item.sale_price,
          stockQuantity: item.stock_quantity,
          inStock: item.in_stock,
          image: item.product_image
        },
        itemTotal
      };
    });

    res.json({
      success: true,
      data: {
        items: processedItems,
        summary: {
          itemCount: cartItems.length,
          totalQuantity: cartItems.reduce((sum, item) => sum + item.quantity, 0),
          subtotal: subtotal,
          estimatedTax: subtotal * 0.08, // 8% tax rate
          estimatedTotal: subtotal * 1.08
        }
      }
    });

  } catch (error) {
    console.error('Cart fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Add item to cart
router.post('/add', authMiddleware, [
  body('productId').isUUID().withMessage('Valid product ID is required'),
  body('quantity').isInt({ min: 1, max: 99 }).withMessage('Quantity must be between 1 and 99')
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

    const { productId, quantity } = req.body;

    // Check if product exists and is available
    const productResult = await query(`
      SELECT id, name, price, sale_price, stock_quantity, in_stock, manage_stock
      FROM products 
      WHERE id = $1 AND status = 'published'
    `, [productId]);

    if (productResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found or not available'
      });
    }

    const product = productResult.rows[0];

    // Check stock availability
    if (product.manage_stock && product.stock_quantity < quantity) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.stock_quantity} items available in stock`
      });
    }

    if (!product.in_stock) {
      return res.status(400).json({
        success: false,
        message: 'Product is currently out of stock'
      });
    }

    // Check if item already exists in cart
    const existingItem = await query(
      'SELECT id, quantity FROM cart_items WHERE user_id = $1 AND product_id = $2',
      [req.user.userId, productId]
    );

    if (existingItem.rows.length > 0) {
      // Update existing item
      const newQuantity = existingItem.rows[0].quantity + quantity;
      
      if (product.manage_stock && product.stock_quantity < newQuantity) {
        return res.status(400).json({
          success: false,
          message: `Cannot add ${quantity} more items. Only ${product.stock_quantity - existingItem.rows[0].quantity} more available.`
        });
      }

      await query(
        'UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE id = $2',
        [newQuantity, existingItem.rows[0].id]
      );

      res.json({
        success: true,
        message: 'Cart updated successfully',
        data: {
          action: 'updated',
          quantity: newQuantity
        }
      });
    } else {
      // Add new item to cart
      const result = await query(`
        INSERT INTO cart_items (user_id, product_id, quantity, created_at, updated_at)
        VALUES ($1, $2, $3, NOW(), NOW())
        RETURNING id, quantity
      `, [req.user.userId, productId, quantity]);

      res.status(201).json({
        success: true,
        message: 'Product added to cart successfully',
        data: {
          action: 'added',
          cartItemId: result.rows[0].id,
          quantity: result.rows[0].quantity
        }
      });
    }

  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update cart item quantity
router.put('/update', authMiddleware, [
  body('cartItemId').isUUID().withMessage('Valid cart item ID is required'),
  body('quantity').isInt({ min: 1, max: 99 }).withMessage('Quantity must be between 1 and 99')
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

    const { cartItemId, quantity } = req.body;

    // Get cart item and product info
    const cartResult = await query(`
      SELECT ci.id, ci.product_id, ci.quantity,
             p.stock_quantity, p.in_stock, p.manage_stock
      FROM cart_items ci
      JOIN products p ON ci.product_id = p.id
      WHERE ci.id = $1 AND ci.user_id = $2
    `, [cartItemId, req.user.userId]);

    if (cartResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cart item not found'
      });
    }

    const cartItem = cartResult.rows[0];

    // Check stock availability
    if (cartItem.manage_stock && cartItem.stock_quantity < quantity) {
      return res.status(400).json({
        success: false,
        message: `Only ${cartItem.stock_quantity} items available in stock`
      });
    }

    if (!cartItem.in_stock) {
      return res.status(400).json({
        success: false,
        message: 'Product is currently out of stock'
      });
    }

    // Update cart item
    await query(
      'UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE id = $2',
      [quantity, cartItemId]
    );

    res.json({
      success: true,
      message: 'Cart item updated successfully',
      data: {
        cartItemId,
        quantity
      }
    });

  } catch (error) {
    console.error('Cart update error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Remove item from cart
router.delete('/remove/:cartItemId', authMiddleware, async (req, res) => {
  try {
    const { cartItemId } = req.params;

    const result = await query(
      'DELETE FROM cart_items WHERE id = $1 AND user_id = $2 RETURNING id',
      [cartItemId, req.user.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cart item not found'
      });
    }

    res.json({
      success: true,
      message: 'Item removed from cart successfully'
    });

  } catch (error) {
    console.error('Cart removal error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Clear entire cart
router.delete('/clear', authMiddleware, async (req, res) => {
  try {
    await query('DELETE FROM cart_items WHERE user_id = $1', [req.user.userId]);

    res.json({
      success: true,
      message: 'Cart cleared successfully'
    });

  } catch (error) {
    console.error('Cart clear error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get cart item count (for navbar badge)
router.get('/count', authMiddleware, async (req, res) => {
  try {
    const result = await query(
      'SELECT COALESCE(SUM(quantity), 0) as count FROM cart_items WHERE user_id = $1',
      [req.user.userId]
    );

    res.json({
      success: true,
      data: {
        count: parseInt(result.rows[0].count)
      }
    });

  } catch (error) {
    console.error('Cart count error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;