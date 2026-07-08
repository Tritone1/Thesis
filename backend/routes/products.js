const express = require('express');
const { body, validationResult } = require('express-validator');
const { query } = require('../config/database');
const { authMiddleware, adminMiddleware, optionalAuthMiddleware } = require('../middleware/auth');
const Ajv = require('ajv');

const router = express.Router();

// Get all products with pagination, filtering, and search
router.get('/', optionalAuthMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 12, 50);
    const offset = (page - 1) * limit;
    const search = req.query.search || '';
    const category = req.query.category || '';
    const sortBy = req.query.sortBy || 'created_at';
    const sortOrder = req.query.sortOrder === 'asc' ? 'ASC' : 'DESC';
    const minPrice = parseFloat(req.query.minPrice) || 0;
    const maxPrice = parseFloat(req.query.maxPrice) || 999999;
    const sellerId = req.query.seller || '';

    let whereConditions = ['p.status = $1', 'p.price BETWEEN $2 AND $3', 'p.in_stock = true', '(p.manage_stock = false OR p.stock_quantity > 0)'];
    let queryParams = ['published', minPrice, maxPrice];
    let paramCount = 3;

    if (sellerId) {
      paramCount++;
      whereConditions.push(`p.seller_id = $${paramCount}`);
      queryParams.push(sellerId);
    }

    if (search) {
      paramCount++;
      whereConditions.push(`(p.name ILIKE $${paramCount} OR p.description ILIKE $${paramCount})`);
      queryParams.push(`%${search}%`);
    }

    if (category) {
      paramCount++;
      whereConditions.push(`c.slug = $${paramCount}`);
      queryParams.push(category);
    }

    const whereClause = whereConditions.join(' AND ');

    // Get total count for pagination
    const countResult = await query(`
      SELECT COUNT(DISTINCT p.id) as total
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE ${whereClause}
    `, queryParams);

    const totalItems = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(totalItems / limit);

    // Get products
    const productsResult = await query(`
      SELECT 
        p.id, p.name, p.slug, p.description, p.short_description,
        p.price, p.sale_price, p.sku, p.stock_quantity, p.in_stock,
        p.featured, p.created_at,
        c.name as category_name, c.slug as category_slug,
        u.first_name as seller_first_name, u.last_name as seller_last_name,
        sp.store_name,
        COALESCE(p.image_url, pi_primary.image_url) as image_url,
        COALESCE(p.image_url, pi_primary.image_url) as primary_image,
        COALESCE(AVG(pr.rating), 0) as average_rating,
        COUNT(pr.id) as review_count
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN users u ON p.seller_id = u.id
      LEFT JOIN seller_profiles sp ON p.seller_id = sp.seller_id
      LEFT JOIN LATERAL (
        SELECT image_url
        FROM product_images
        WHERE product_id = p.id
        ORDER BY CASE WHEN is_primary THEN 0 ELSE 1 END, COALESCE(sort_order, 0), created_at
        LIMIT 1
      ) pi_primary ON true
      LEFT JOIN product_reviews pr ON p.id = pr.product_id AND pr.is_approved = true
      WHERE ${whereClause}
      GROUP BY 
        p.id, p.name, p.slug, p.description, p.short_description,
        p.price, p.sale_price, p.sku, p.stock_quantity, p.in_stock,
        p.featured, p.created_at,
        c.name, c.slug, u.first_name, u.last_name, sp.store_name, p.image_url, pi_primary.image_url
      ORDER BY p.${sortBy} ${sortOrder}
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `, [...queryParams, limit, offset]);

    res.json({
      success: true,
      data: {
        products: productsResult.rows,
        pagination: {
          page,
          limit,
          totalItems,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      }
    });

  } catch (error) {
    console.error('Products fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get featured products
router.get('/featured', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 8, 20);

    // Use approved reviews to select only highly rated products.
    const result = await query(`
        SELECT
        p.id, p.name, p.slug, p.short_description,
        p.price, p.sale_price, p.sku, p.stock_quantity, p.in_stock,
        p.featured,
        c.name as category_name, c.slug as category_slug,
        u.first_name as seller_first_name, u.last_name as seller_last_name,
        sp.store_name,
        COALESCE(p.image_url, pi_primary.image_url) as image_url,
        COALESCE(p.image_url, pi_primary.image_url) as primary_image,
        COALESCE(ar.avg_rating, 0) as average_rating,
        COALESCE(rc.review_count, 0) as review_count,
        p.created_at
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN users u ON p.seller_id = u.id
      LEFT JOIN seller_profiles sp ON p.seller_id = sp.seller_id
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
        SELECT product_id, AVG(rating) AS avg_rating
        FROM product_reviews
        WHERE is_approved = true
        GROUP BY product_id
      ) ar ON ar.product_id = p.id
      WHERE p.status = 'published'
        AND p.in_stock = true
        AND ar.avg_rating >= 4
        ORDER BY ar.avg_rating DESC, rc.review_count DESC, p.created_at DESC
      LIMIT $1
    `, [limit]);

    res.json({
      success: true,
      data: {
        products: result.rows
      }
    });

  } catch (error) {
    console.error('Featured products fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get single product by ID or slug
router.get('/:identifier', optionalAuthMiddleware, async (req, res) => {
  try {
    const { identifier } = req.params;
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

    const result = await query(`
      SELECT 
        p.*, 
        c.name as category_name, c.slug as category_slug,
        MAX(u.first_name) as seller_first_name,
        MAX(u.last_name) as seller_last_name,
        MAX(sp.store_name) as store_name,
        COALESCE(AVG(pr.rating), 0) as average_rating,
        COUNT(pr.id) as review_count
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN users u ON p.seller_id = u.id
      LEFT JOIN seller_profiles sp ON p.seller_id = sp.seller_id
      LEFT JOIN product_reviews pr ON p.id = pr.product_id AND pr.is_approved = true
      WHERE ${isUUID ? 'p.id = $1' : 'p.slug = $1'} AND p.status = 'published'
      GROUP BY p.id, c.name, c.slug
    `, [identifier]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const product = result.rows[0];

    // Get product images
    const imagesResult = await query(
      'SELECT image_url, alt_text, is_primary FROM product_images WHERE product_id = $1 ORDER BY sort_order',
      [product.id]
    );

    // Get sizes and colors
    const sizesResult = await query(
      'SELECT size_value, sort_order FROM product_sizes WHERE product_id = $1 ORDER BY sort_order',
      [product.id]
    );
    const colorsResult = await query(
      'SELECT color_value, sort_order FROM product_colors WHERE product_id = $1 ORDER BY sort_order',
      [product.id]
    );

    // Get recent reviews
    const reviewsResult = await query(`
      SELECT 
        pr.rating, pr.title, pr.review, pr.created_at, pr.is_verified_purchase,
        u.first_name, u.last_name
      FROM product_reviews pr
      JOIN users u ON pr.user_id = u.id
      WHERE pr.product_id = $1 AND pr.is_approved = true
      ORDER BY pr.created_at DESC
      LIMIT 10
    `, [product.id]);

    res.json({
      success: true,
      data: {
        product: {
          ...product,
          images: imagesResult.rows,
          sizes: (sizesResult.rows || []).map(r => r.size_value),
          colors: (colorsResult.rows || []).map(r => r.color_value),
          reviews: reviewsResult.rows
        }
      }
    });

  } catch (error) {
    console.error('Product fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Create product (Admin only)
router.post('/', authMiddleware, adminMiddleware, [
  body('name').notEmpty().trim().escape().withMessage('Product name is required'),
  body('description').optional().trim(),
  body('price').isFloat({ min: 0 }).withMessage('Valid price is required'),
  body('sku').notEmpty().trim().withMessage('SKU is required'),
  body('stockQuantity').isInt({ min: 0 }).withMessage('Valid stock quantity is required')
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

    const {
      name, description, shortDescription, price, salePrice,
      sku, stockQuantity, categoryId, featured, weight,
      dimensionsLength, dimensionsWidth, dimensionsHeight, details
    } = req.body;

    // Create slug from name
    const slug = name.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/\s+/g, '-');

    // Check if SKU already exists
    const existingSku = await query('SELECT id FROM products WHERE sku = $1', [sku]);
    if (existingSku.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'SKU already exists'
      });
    }

    // If there is a category schema, validate details against it
    if (categoryId && details !== undefined) {
      try {
        const specRes = await query('SELECT schema FROM category_specs WHERE category_id = $1', [categoryId]);
        if (specRes.rows.length > 0 && specRes.rows[0].schema) {
          const ajv = new Ajv({ allErrors: true, strict: false });
          const validate = ajv.compile(specRes.rows[0].schema);
          const valid = validate(details);
          if (!valid) {
            return res.status(400).json({ success: false, message: 'Product details validation failed', errors: validate.errors });
          }
        }
      } catch (err) {
        console.warn('Could not validate details against category schema:', err.message || err);
      }
    }

    const result = await query(`
      INSERT INTO products (
        name, slug, description, short_description, price, sale_price,
        sku, stock_quantity, category_id, featured, weight,
        dimensions_length, dimensions_width, dimensions_height,
        details, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), NOW())
      RETURNING *
    `, [
      name, slug, description, shortDescription, price, salePrice || null,
      sku, stockQuantity, categoryId || null, featured || false, weight || null,
      dimensionsLength || null, dimensionsWidth || null, dimensionsHeight || null,
      details || null
    ]);

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: { product: result.rows[0] }
    });

  } catch (error) {
    console.error('Product creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update product (Admin only)
router.put('/:id', authMiddleware, adminMiddleware, [
  body('name').optional().notEmpty().trim().escape(),
  body('price').optional().isFloat({ min: 0 }),
  body('stockQuantity').optional().isInt({ min: 0 })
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

    const { id } = req.params;
    const updates = [];
    const values = [];
    let paramCount = 1;

    // Build dynamic update query
    Object.entries(req.body).forEach(([key, value]) => {
      if (value !== undefined) {
        const columnMap = {
          name: 'name',
          description: 'description',
          shortDescription: 'short_description',
          price: 'price',
          salePrice: 'sale_price',
          stockQuantity: 'stock_quantity',
          categoryId: 'category_id',
          featured: 'featured',
          status: 'status',
          details: 'details'
        };

        if (columnMap[key]) {
          updates.push(`${columnMap[key]} = $${paramCount}`);
          values.push(value);
          paramCount++;
        }
      }
    });

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updates.push('updated_at = NOW()');
    values.push(id);

    const result = await query(`
      UPDATE products 
      SET ${updates.join(', ')} 
      WHERE id = $${paramCount}
      RETURNING *
    `, values);

    // If sizes/colors arrays are provided, replace existing values
    if (Array.isArray(req.body.sizes)) {
      try {
        await query('DELETE FROM product_sizes WHERE product_id = $1', [id]);
        let so = 0;
        for (const s of (req.body.sizes || []).filter(Boolean)) {
          so += 1;
          await query(
            `INSERT INTO product_sizes (product_id, size_value, sort_order, created_at) VALUES ($1, $2, $3, NOW())`,
            [id, s, so]
          );
        }
      } catch (err) {
        console.error('Failed to update product sizes:', err);
      }
    }

    if (Array.isArray(req.body.colors)) {
      try {
        await query('DELETE FROM product_colors WHERE product_id = $1', [id]);
        let co = 0;
        for (const c of (req.body.colors || []).filter(Boolean)) {
          co += 1;
          await query(
            `INSERT INTO product_colors (product_id, color_value, sort_order, created_at) VALUES ($1, $2, $3, NOW())`,
            [id, c, co]
          );
        }
      } catch (err) {
        console.error('Failed to update product colors:', err);
      }
    }

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: { product: result.rows[0] }
    });

  } catch (error) {
    console.error('Product update error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Delete product (Admin only)
router.delete('/:id', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query('DELETE FROM products WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });

  } catch (error) {
    console.error('Product deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// ==============================================
// SELLER PRODUCT MANAGEMENT ROUTES
// ==============================================

// Get seller's own products
router.get('/seller/products', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 12, 50);
    const offset = (page - 1) * limit;
    const search = req.query.search || '';
    // Get total count and products (primary attempt: filter by seller_id)
    let totalItems = 0;
    let totalPages = 0;
    let result;

    try {
      const countResult = await query(`
        SELECT COUNT(*) as total FROM products 
        WHERE seller_id = $1 AND (name ILIKE $2 OR sku ILIKE $2)
      `, [req.user.userId, `%${search}%`]);

      totalItems = parseInt(countResult.rows[0].total);
      totalPages = Math.ceil(totalItems / limit);

      // Get products
      result = await query(`
        SELECT 
          id, name, slug, description, sku, price, sale_price,
          stock_quantity, in_stock, status, image_url, created_at, updated_at
        FROM products
        WHERE seller_id = $1 AND (name ILIKE $2 OR sku ILIKE $2)
        ORDER BY created_at DESC
        LIMIT $3 OFFSET $4
      `, [req.user.userId, `%${search}%`, limit, offset]);
    } catch (err) {
      // If seller_id column is missing or other schema issue, fall back to returning products without seller filter
      if (err && (err.code === '42703' || /seller_id/.test(err.message || ''))) {
        console.warn('Seller products query failed, falling back to unfiltered product list:', err.message || err);

        const countResult = await query(`
          SELECT COUNT(*) as total FROM products WHERE (name ILIKE $1 OR sku ILIKE $1)
        `, [`%${search}%`]);

        totalItems = parseInt(countResult.rows[0].total);
        totalPages = Math.ceil(totalItems / limit);

        result = await query(`
          SELECT 
            id, name, slug, description, sku, price, sale_price,
            stock_quantity, in_stock, status, image_url, created_at, updated_at
          FROM products
          WHERE (name ILIKE $1 OR sku ILIKE $1)
          ORDER BY created_at DESC
          LIMIT $2 OFFSET $3
        `, [`%${search}%`, limit, offset]);
      } else {
        throw err;
      }
    }

    res.json({
      success: true,
      data: {
        products: (result && result.rows) || [],
        pagination: {
          page,
          limit,
          totalItems,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      }
    });

  } catch (error) {
    console.error('Seller products fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Create product as seller
router.post('/seller/create', authMiddleware, [
  body('name').notEmpty().trim().escape().withMessage('Product name is required'),
  body('description').optional().trim(),
  body('price').isFloat({ min: 0 }).withMessage('Valid price is required'),
  body('sku').notEmpty().trim().withMessage('SKU is required'),
  body('stockQuantity').isInt({ min: 0 }).withMessage('Valid stock quantity is required')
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

    // Verify seller profile exists
    const sellerProfile = await query('SELECT id FROM seller_profiles WHERE seller_id = $1', [req.user.userId]);
    if (sellerProfile.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Create a store profile before adding products'
      });
    }

    const {
      name, description, shortDescription, price, salePrice,
      sku, stockQuantity, categoryId, featured, weight,
      dimensionsLength, dimensionsWidth, dimensionsHeight, imageUrl, images,
      sizes, colors, details
    } = req.body;

    // Require at least 3 images for seller products
    const providedImages = Array.isArray(images) ? images.filter(Boolean) : [];
    const providedSizes = Array.isArray(sizes) ? sizes.filter(Boolean) : [];
    const providedColors = Array.isArray(colors) ? colors.filter(Boolean) : [];
    if (providedImages.length < 3) {
      return res.status(400).json({
        success: false,
        message: 'At least 3 product images are required for seller products'
      });
    }

    // Create slug from name
    const slug = name.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/\s+/g, '-');

    // Check if SKU already exists for this seller
    const existingSku = await query(
      'SELECT id FROM products WHERE sku = $1 AND seller_id = $2',
      [sku, req.user.userId]
    );
    if (existingSku.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'This SKU already exists for your products'
      });
    }

    // Use first provided image as primary (fallback to imageUrl if provided)
    const primaryImage = providedImages.length ? providedImages[0] : (imageUrl || null);

    // Validate details against category schema if provided
    if (categoryId && details !== undefined) {
      try {
        const specRes = await query('SELECT schema FROM category_specs WHERE category_id = $1', [categoryId]);
        if (specRes.rows.length > 0 && specRes.rows[0].schema) {
          const ajv = new Ajv({ allErrors: true, strict: false });
          const validate = ajv.compile(specRes.rows[0].schema);
          const valid = validate(details);
          if (!valid) {
            return res.status(400).json({ success: false, message: 'Product details validation failed', errors: validate.errors });
          }
        }
      } catch (err) {
        console.warn('Could not validate seller details against category schema:', err.message || err);
      }
    }

    // Insert product and associated images in a transaction
    try {
      await query('BEGIN');

      const result = await query(`
        INSERT INTO products (
          name, slug, description, short_description, price, sale_price,
          sku, stock_quantity, category_id, featured, weight,
          dimensions_length, dimensions_width, dimensions_height,
          details, seller_id, image_url, status, in_stock, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, NOW(), NOW())
        RETURNING *
      `, [
        name, slug, description, shortDescription, price, salePrice || null,
        sku, stockQuantity, categoryId || null, featured || false, weight || null,
        dimensionsLength || null, dimensionsWidth || null, dimensionsHeight || null,
        details || null,
        req.user.userId, primaryImage || null, 'published', stockQuantity > 0
      ]);

      const product = result.rows[0];

      // Insert product images (preserve order)
      let sortOrder = 0;
      for (const imgUrl of providedImages) {
        sortOrder += 1;
        const isPrimary = sortOrder === 1;
        await query(
          `INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order, created_at)
           VALUES ($1, $2, $3, $4, $5, NOW())`,
          [product.id, imgUrl, null, isPrimary, sortOrder]
        );
      }

      // Insert sizes
      let sizeOrder = 0;
      for (const sizeVal of providedSizes) {
        sizeOrder += 1;
        await query(
          `INSERT INTO product_sizes (product_id, size_value, sort_order, created_at)
           VALUES ($1, $2, $3, NOW())`,
          [product.id, sizeVal, sizeOrder]
        );
      }

      // Insert colors
      let colorOrder = 0;
      for (const colorVal of providedColors) {
        colorOrder += 1;
        await query(
          `INSERT INTO product_colors (product_id, color_value, sort_order, created_at)
           VALUES ($1, $2, $3, NOW())`,
          [product.id, colorVal, colorOrder]
        );
      }

      await query('COMMIT');

      res.status(201).json({
        success: true,
        message: 'Product created successfully',
        data: { product }
      });

    } catch (err) {
      await query('ROLLBACK');
      console.error('Seller product creation error (transaction):', err);
      return res.status(500).json({ success: false, message: 'Internal server error' });
    }

  } catch (error) {
    console.error('Seller product creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update seller's own product
router.put('/seller/:id', authMiddleware, [
  body('name').optional().notEmpty().trim().escape(),
  body('price').optional().isFloat({ min: 0 }),
  body('stockQuantity').optional().isInt({ min: 0 })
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

    const { id } = req.params;

    // Verify product belongs to seller
    const product = await query('SELECT id FROM products WHERE id = $1 AND seller_id = $2', 
      [id, req.user.userId]);
    if (product.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to edit this product'
      });
    }

    const updates = [];
    const values = [];
    let paramCount = 1;

    // Build dynamic update query
    Object.entries(req.body).forEach(([key, value]) => {
      if (value !== undefined) {
        const columnMap = {
          name: 'name',
          description: 'description',
          shortDescription: 'short_description',
          price: 'price',
          salePrice: 'sale_price',
          sku: 'sku',
          stockQuantity: 'stock_quantity',
          categoryId: 'category_id',
          featured: 'featured',
          status: 'status',
          weight: 'weight',
          dimensionsLength: 'dimensions_length',
          dimensionsWidth: 'dimensions_width',
          dimensionsHeight: 'dimensions_height',
          imageUrl: 'image_url',
          details: 'details'
        };

        if (columnMap[key]) {
          updates.push(`${columnMap[key]} = $${paramCount}`);
          values.push(value);
          paramCount++;
        }
      }
    });

    if (req.body.sku) {
      const existingSku = await query(
        'SELECT id FROM products WHERE sku = $1 AND seller_id = $2 AND id <> $3',
        [req.body.sku, req.user.userId, id]
      );
      if (existingSku.rows.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'This SKU already exists for your products'
        });
      }
    }

    if (req.body.stockQuantity !== undefined) {
      updates.push(`in_stock = $${paramCount}`);
      values.push(parseInt(req.body.stockQuantity, 10) > 0);
      paramCount++;
    }

    const hasRelatedUpdates = Array.isArray(req.body.images) || Array.isArray(req.body.sizes) || Array.isArray(req.body.colors);

    if (updates.length === 0 && !hasRelatedUpdates) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    let updatedProduct;

    if (updates.length > 0) {
      updates.push('updated_at = NOW()');
      values.push(id);

      const result = await query(`
        UPDATE products 
        SET ${updates.join(', ')} 
        WHERE id = $${paramCount}
        RETURNING *
      `, values);

      updatedProduct = result.rows[0];
    } else {
      const result = await query('SELECT * FROM products WHERE id = $1', [id]);
      updatedProduct = result.rows[0];
    }

    if (!updatedProduct) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    if (Array.isArray(req.body.images)) {
      try {
        const providedImages = req.body.images.filter(Boolean);
        if (providedImages.length > 0) {
          await query('DELETE FROM product_images WHERE product_id = $1', [id]);
          let imageOrder = 0;
          for (const imgUrl of providedImages) {
            imageOrder += 1;
            await query(
              `INSERT INTO product_images (product_id, image_url, alt_text, is_primary, sort_order, created_at)
               VALUES ($1, $2, $3, $4, $5, NOW())`,
              [id, imgUrl, null, imageOrder === 1, imageOrder]
            );
          }
          await query('UPDATE products SET image_url = $1, updated_at = NOW() WHERE id = $2', [providedImages[0], id]);
          updatedProduct.image_url = providedImages[0];
        }
      } catch (err) {
        console.error('Failed to update product images:', err);
      }
    }

    if (Array.isArray(req.body.sizes)) {
      try {
        await query('DELETE FROM product_sizes WHERE product_id = $1', [id]);
        let sizeOrder = 0;
        for (const sizeVal of req.body.sizes.filter(Boolean)) {
          sizeOrder += 1;
          await query(
            `INSERT INTO product_sizes (product_id, size_value, sort_order, created_at)
             VALUES ($1, $2, $3, NOW())`,
            [id, sizeVal, sizeOrder]
          );
        }
      } catch (err) {
        console.error('Failed to update product sizes:', err);
      }
    }

    if (Array.isArray(req.body.colors)) {
      try {
        await query('DELETE FROM product_colors WHERE product_id = $1', [id]);
        let colorOrder = 0;
        for (const colorVal of req.body.colors.filter(Boolean)) {
          colorOrder += 1;
          await query(
            `INSERT INTO product_colors (product_id, color_value, sort_order, created_at)
             VALUES ($1, $2, $3, NOW())`,
            [id, colorVal, colorOrder]
          );
        }
      } catch (err) {
        console.error('Failed to update product colors:', err);
      }
    }

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: { product: updatedProduct }
    });

  } catch (error) {
    console.error('Seller product update error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Delete seller's own product
router.delete('/seller/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    // Verify product belongs to seller
    const product = await query('SELECT id FROM products WHERE id = $1 AND seller_id = $2', 
      [id, req.user.userId]);
    if (product.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this product'
      });
    }

    await query('DELETE FROM products WHERE id = $1', [id]);

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });

  } catch (error) {
    console.error('Seller product deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get product categories
router.get('/categories/list', async (req, res) => {
  try {
    const result = await query(`
      SELECT c.*, COUNT(p.id) as product_count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id AND p.status = 'published'
      WHERE c.is_active = true
      GROUP BY c.id
      ORDER BY c.name
    `);

    res.json({
      success: true,
      data: { categories: result.rows }
    });

  } catch (error) {
    console.error('Categories fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get category spec (JSON Schema) for a category
router.get('/categories/:id/spec', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await query('SELECT schema, ui_schema FROM category_specs WHERE category_id = $1', [id]);
    if (result.rows.length === 0) {
      return res.json({ success: true, data: { schema: null, uiSchema: null } });
    }
    res.json({ success: true, data: { schema: result.rows[0].schema, uiSchema: result.rows[0].ui_schema } });
  } catch (error) {
    console.error('Category spec fetch error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// Create/Update category spec (Admin only)
router.put('/categories/:id/spec', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { schema, uiSchema } = req.body;
    await query(`
      INSERT INTO category_specs (category_id, schema, ui_schema, created_by, created_at, updated_at)
      VALUES ($1, $2, $3, $4, NOW(), NOW())
      ON CONFLICT (category_id) DO UPDATE SET schema = EXCLUDED.schema, ui_schema = EXCLUDED.ui_schema, updated_at = NOW()
    `, [id, schema || null, uiSchema || null, req.user.userId || null]);

    res.json({ success: true, message: 'Category spec saved' });
  } catch (error) {
    console.error('Category spec save error:', error);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// ── Product Reviews ──────────────────────────────────────────────────────────

// Get all reviews for a product
router.get('/:productId/reviews', async (req, res) => {
  try {
    const { productId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);
    const offset = (page - 1) * limit;

    const countResult = await query(
      'SELECT COUNT(*) as total FROM product_reviews WHERE product_id = $1 AND is_approved = true',
      [productId]
    );
    const totalItems = parseInt(countResult.rows[0].total);

    const result = await query(`
      SELECT 
        pr.id, pr.product_id, pr.user_id, pr.rating, pr.title, pr.review,
        pr.is_verified_purchase, pr.created_at,
        u.first_name, u.last_name
      FROM product_reviews pr
      JOIN users u ON pr.user_id = u.id
      WHERE pr.product_id = $1 AND pr.is_approved = true
      ORDER BY pr.created_at DESC
      LIMIT $2 OFFSET $3
    `, [productId, limit, offset]);

    res.json({
      success: true,
      data: {
        reviews: result.rows,
        pagination: {
          page,
          limit,
          totalItems,
          totalPages: Math.ceil(totalItems / limit)
        }
      }
    });
  } catch (error) {
    console.error('Reviews fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Add a review
router.post('/:productId/reviews', authMiddleware, [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('title').optional().notEmpty().trim().escape(),
  body('review').notEmpty().trim().escape().withMessage('Review text is required')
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

    const { productId } = req.params;
    const { rating, title, review } = req.body;
    const userId = req.user.userId;

    // Check if product exists
    const productCheck = await query('SELECT id FROM products WHERE id = $1', [productId]);
    if (productCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Check if user already reviewed this product
    const existingReview = await query(
      'SELECT id FROM product_reviews WHERE product_id = $1 AND user_id = $2',
      [productId, userId]
    );
    if (existingReview.rows.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'You have already reviewed this product'
      });
    }

    // Check if user purchased this product
    const purchaseCheck = await query(`
      SELECT 1 FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      WHERE o.user_id = $1 AND oi.product_id = $2 AND o.status IN ('delivered', 'completed')
      LIMIT 1
    `, [userId, productId]);
    const isVerifiedPurchase = purchaseCheck.rows.length > 0;

    // Create review
    const result = await query(`
      INSERT INTO product_reviews (product_id, user_id, rating, title, review, is_verified_purchase)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [productId, userId, rating, title || null, review, isVerifiedPurchase]);

    const newReview = result.rows[0];

    res.status(201).json({
      success: true,
      message: 'Review created successfully',
      data: {
        review: {
          id: newReview.id,
          rating: newReview.rating,
          title: newReview.title,
          review: newReview.review,
          isVerifiedPurchase: newReview.is_verified_purchase,
          createdAt: newReview.created_at
        }
      }
    });
  } catch (error) {
    console.error('Review creation error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update a review
router.put('/:productId/reviews/:reviewId', authMiddleware, [
  body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('title').optional().trim().escape(),
  body('review').optional().trim().escape()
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

    const { reviewId } = req.params;
    const userId = req.user.userId;
    const { rating, title, review } = req.body;

    // Check if review exists and belongs to user
    const reviewCheck = await query(
      'SELECT id FROM product_reviews WHERE id = $1 AND user_id = $2',
      [reviewId, userId]
    );
    if (reviewCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Review not found or unauthorized'
      });
    }

    // Build update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (rating !== undefined) {
      updates.push(`rating = $${paramCount}`);
      values.push(rating);
      paramCount++;
    }
    if (title !== undefined) {
      updates.push(`title = $${paramCount}`);
      values.push(title);
      paramCount++;
    }
    if (review !== undefined) {
      updates.push(`review = $${paramCount}`);
      values.push(review);
      paramCount++;
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updates.push(`updated_at = NOW()`);
    values.push(reviewId);

    const result = await query(
      `UPDATE product_reviews SET ${updates.join(', ')} WHERE id = $${paramCount + 1} RETURNING *`,
      values
    );

    const updatedReview = result.rows[0];

    res.json({
      success: true,
      message: 'Review updated successfully',
      data: {
        review: updatedReview
      }
    });
  } catch (error) {
    console.error('Review update error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Delete a review
router.delete('/:productId/reviews/:reviewId', authMiddleware, async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user.userId;

    // Check if review exists and belongs to user
    const reviewCheck = await query(
      'SELECT id FROM product_reviews WHERE id = $1 AND user_id = $2',
      [reviewId, userId]
    );
    if (reviewCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Review not found or unauthorized'
      });
    }

    // Delete review
    await query('DELETE FROM product_reviews WHERE id = $1', [reviewId]);

    res.json({
      success: true,
      message: 'Review deleted successfully'
    });
  } catch (error) {
    console.error('Review deletion error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;
