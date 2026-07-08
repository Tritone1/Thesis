const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const cookieParser = require('cookie-parser');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const paymentRoutes = require('./routes/payments');
const inventoryRoutes = require('./routes/inventory');
const aiChatRoutes = require('./routes/aiChat');
const adminRoutes = require('./routes/admin');
const sellerRoutes = require('./routes/seller');
const wishlistRoutes = require('./routes/wishlist');
const searchRoutes = require('./routes/search');
const storesRoutes = require('./routes/stores');
const trackingRoutes = require('./routes/tracking');
const analyticsRoutes = require('./routes/analytics');
const couponRoutes = require('./routes/coupons');
const returnRoutes = require('./routes/returns');
const preferencesRoutes = require('./routes/preferences');
const reviewModerationRoutes = require('./routes/reviewModeration');
const comparisonRoutes = require('./routes/comparison');
const notificationRoutes = require('./routes/notifications');
const giftCardRoutes = require('./routes/giftCards');
const promotionRoutes = require('./routes/promotions');
const localPickupRoutes = require('./routes/localPickup');
const preOrderRoutes = require('./routes/preOrders');
const subscriptionRoutes = require('./routes/subscriptions');
const customerGroupRoutes = require('./routes/customerGroups');
const merchandisingRoutes = require('./routes/merchandising');
const uploadsRoutes = require('./routes/uploads');
const { query } = require('./config/database');
const { optionalAuthMiddleware } = require('./middleware/auth');
const { initializeSearchIndices } = require('./services/searchService');
const { initializeWishlistSchema } = require('./services/wishlistService');
const { initializeAIConversationSchema } = require('./services/aiConversationService');
const { initializeBackInStockSchema } = require('./services/backInStockService');
const { initializePromotionsSchema } = require('./services/promotionService');
const { initializeLocalPickupSchema } = require('./services/localPickupService');
const { initializePreOrderSchema } = require('./services/preOrderService');
const { initializeSubscriptionSchema } = require('./services/subscriptionService');
const { initializeCustomerGroupsSchema } = require('./services/customerGroupService');
const { initializeMerchandisingSchema } = require('./services/merchandisingService');
const {
  authLimiter,
  passwordResetLimiter,
  searchLimiter,
  apiLimiter,
  paymentLimiter,
  adminLimiter,
  aiChatLimiter,
  ipBlacklistMiddleware,
  rateLimitStatusMiddleware
} = require('./services/rateLimitService');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware - Helmet with comprehensive headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      imgSrc: ["'self'", 'data:', 'https:'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      connectSrc: ["'self'", 'http://localhost:4000', 'http://localhost:3000'],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"]
    },
    reportOnly: false
  },
  hsts: {
    maxAge: 31536000, // 1 year in seconds
    includeSubDomains: true,
    preload: true
  },
  frameguard: {
    action: 'deny' // Prevent clickjacking
  },
  noSniff: true, // Prevent MIME type sniffing
  referrerPolicy: {
    policy: 'strict-origin-when-cross-origin'
  },
  xssFilter: true // Enable XSS filter
}));

// CORS configuration
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400 // 24 hours
}));

// Additional security headers
app.use((req, res, next) => {
  // Remove powered by header
  res.removeHeader('X-Powered-By');
  // Prevent browsers from MIME-sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Enable XSS protection
  res.setHeader('X-XSS-Protection', '1; mode=block');
  // Control referrer information
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Permissions policy (formerly Feature-Policy)
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
});

// Parse cookies
app.use(cookieParser());

// IP Blacklist Middleware (check before processing any request)
app.use(ipBlacklistMiddleware);

// Rate limit status middleware
app.use(rateLimitStatusMiddleware);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
// Block DELETE requests from non-admin users to prevent accidental data removal.
// This uses the optional auth middleware to populate `req.user` when a token
// is present; admins are allowed to continue, all others receive 403.
app.use(async (req, res, next) => {
  if (req.method !== 'DELETE') return next();

  // Allow DELETE on certain user-scoped endpoints (e.g. wishlist) which
  // perform their own authentication and ownership checks.
  const allowedDeletePrefixes = ['/api/wishlist'];
  if (allowedDeletePrefixes.some(prefix => req.path.startsWith(prefix))) {
    return next();
  }

  try {
    // populate req.user if Authorization header or cookie present
    await optionalAuthMiddleware(req, res, () => {});
  } catch (e) {
    // ignore auth errors here — treat as unauthenticated
  }

  if (req.user && req.user.role === 'admin') return next();

  return res.status(403).json({
    success: false,
    message: 'Delete operations are disabled via the API. Contact an administrator.'
  });
});
// Serve uploaded files publicly and allow cross-origin resource loading for images
app.use('/uploads', (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(path.join(__dirname, 'public', 'uploads')));

// Endpoint-Specific Rate Limiters
// Auth endpoints - Strict (5 requests per 15 minutes)
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/forgot-password', passwordResetLimiter);
app.use('/api/auth/reset-password', passwordResetLimiter);

// Payment endpoints - Very Strict (10 requests per hour)
app.use('/api/payments', paymentLimiter);

// Search endpoints - Moderate (300 per hour)
app.use('/api/search', searchLimiter);

// Admin endpoints - Moderate (200 per 15 minutes)
app.use('/api/admin', adminLimiter);
app.use('/api/analytics', adminLimiter);

// AI Chat endpoints - Cost protection (30 per hour per user)
app.use('/api/ai-chat', aiChatLimiter);

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/ai-chat', aiChatRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/seller', sellerRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/stores', storesRoutes);
app.use('/api/tracking', trackingRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/returns', returnRoutes);
app.use('/api/preferences', preferencesRoutes);
app.use('/api/comparison', comparisonRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/gift-cards', giftCardRoutes);
app.use('/api/promotions', promotionRoutes);
app.use('/api/pickup-locations', localPickupRoutes);
app.use('/api/pre-orders', preOrderRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/customer-groups', customerGroupRoutes);
app.use('/api/merchandising', merchandisingRoutes);
app.use('/api/uploads', uploadsRoutes);
app.use('/api/admin/reviews', reviewModerationRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    message: 'E-commerce API is running',
    timestamp: new Date().toISOString()
  });
});

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Ensure inventory table exists then start the server
async function start() {
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS inventory (
        product_id VARCHAR(255) PRIMARY KEY,
        quantity INTEGER NOT NULL DEFAULT 0
      );
    `);
    console.log('✅ Ensured inventory table exists');
  } catch (err) {
    console.error('❌ Failed to ensure inventory table:', err);
  }

  // Add password reset columns to users table if they don't exist
  try {
    await query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token VARCHAR(255);
    `);
    await query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token_expiry TIMESTAMP WITH TIME ZONE;
    `);
    console.log('✅ Password reset columns added to users table');
  } catch (err) {
    console.error('⚠️ Note: Password reset columns:', err.message);
  }

  // Ensure order_shipments table exists with proper constraints
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS order_shipments (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        tracking_number VARCHAR(100),
        carrier VARCHAR(100) DEFAULT 'Standard Shipping',
        status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'shipped', 'in_transit', 'arriving', 'delivered', 'cancelled')),
        shipped_date TIMESTAMP WITH TIME ZONE,
        delivered_date TIMESTAMP WITH TIME ZONE,
        estimated_delivery TIMESTAMP WITH TIME ZONE,
        location VARCHAR(255),
        notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Ensured order_shipments table exists with status constraints');
  } catch (err) {
    console.error('⚠️ Note: order_shipments table setup:', err.message);
  }

  // Patch orders status constraint to allow 'completed'
  try {
    await query(`ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check`);
    await query(`ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN ('pending', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'refunded'))`);
    console.log('✅ Orders status constraint updated');
  } catch (err) {
    console.error('❌ Failed to update orders constraint:', err.message);
  }

  // Ensure seller_profiles table exists
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS seller_profiles (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        seller_id UUID REFERENCES users(id) ON DELETE CASCADE UNIQUE,
        store_name VARCHAR(200) NOT NULL DEFAULT '',
        store_slug VARCHAR(200) UNIQUE,
        description TEXT,
        logo_url VARCHAR(500),
        banner_url VARCHAR(500),
        phone VARCHAR(30),
        address VARCHAR(255),
        city VARCHAR(100),
        state VARCHAR(100),
        postal_code VARCHAR(20),
        country VARCHAR(100),
        rating DECIMAL(3,2) DEFAULT 0,
        total_reviews INTEGER DEFAULT 0,
        total_sales INTEGER DEFAULT 0,
        is_verified BOOLEAN DEFAULT false,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('✅ Ensured seller_profiles table exists');
  } catch (err) {
    console.error('❌ Failed to ensure seller_profiles table:', err.message);
  }

  // Ensure product_sizes and product_colors tables exist
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS product_sizes (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        product_id UUID REFERENCES products(id) ON DELETE CASCADE,
        size_value VARCHAR(50) NOT NULL,
        sort_order INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await query(`
      CREATE TABLE IF NOT EXISTS product_colors (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        product_id UUID REFERENCES products(id) ON DELETE CASCADE,
        color_value VARCHAR(100) NOT NULL,
        sort_order INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await query(`CREATE INDEX IF NOT EXISTS idx_product_sizes_product ON product_sizes(product_id);`);
    await query(`CREATE INDEX IF NOT EXISTS idx_product_colors_product ON product_colors(product_id);`);
    console.log('✅ Ensured product_sizes and product_colors tables exist');
  } catch (err) {
    console.error('❌ Failed to ensure product sizes/colors tables:', err.message);
  }

  // Ensure products.details JSONB column and category_specs table for per-category schemas
  try {
    await query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS details JSONB;`);
    await query(`
      CREATE TABLE IF NOT EXISTS category_specs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        category_id UUID UNIQUE REFERENCES categories(id) ON DELETE CASCADE,
        schema JSONB,
        ui_schema JSONB,
        created_by UUID,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await query(`CREATE INDEX IF NOT EXISTS idx_products_details_gin ON products USING gin(details);`);
    console.log('✅ Ensured products.details column and category_specs table');
  } catch (err) {
    console.error('⚠️ Note: Failed to ensure details/schema tables:', err.message);
  }

  // Initialize full-text search indices
  try {
    await initializeSearchIndices();
  } catch (err) {
    console.error('⚠️ Note: Search indices:', err.message);
  }

  // Initialize wishlist schema
  try {
    await initializeWishlistSchema();
  } catch (err) {
    console.error('⚠️ Note: Wishlist schema:', err.message);
  }

  // Initialize AI conversation schema
  try {
    await initializeAIConversationSchema();
  } catch (err) {
    console.error('⚠️ Note: AI conversation schema:', err.message);
  }

  // Initialize gift cards schema
  try {
    const { initializeGiftCardsSchema } = require('./services/giftCardService');
    await initializeGiftCardsSchema();
  } catch (err) {
    console.error('⚠️ Note: Gift card schema:', err.message);
  }

  // Initialize back-in-stock notifications schema
  try {
    await initializeBackInStockSchema();
  } catch (err) {
    console.error('⚠️ Note: Back-in-stock schema:', err.message);
  }

  // Initialize promotions schema
  try {
    await initializePromotionsSchema();
  } catch (err) {
    console.error('⚠️ Note: Promotions schema:', err.message);
  }

  // Initialize local pickup schema
  try {
    await initializeLocalPickupSchema();
  } catch (err) {
    console.error('⚠️ Note: Local pickup schema:', err.message);
  }

  // Initialize pre-order schema
  try {
    await initializePreOrderSchema();
  } catch (err) {
    console.error('⚠️ Note: Pre-order schema:', err.message);
  }

  // Initialize subscription schema
  try {
    await initializeSubscriptionSchema();
  } catch (err) {
    console.error('⚠️ Note: Subscription schema:', err.message);
  }

  // Initialize customer groups schema
  try {
    await initializeCustomerGroupsSchema();
  } catch (err) {
    console.error('⚠️ Note: Customer groups schema:', err.message);
  }

  // Initialize merchandising schema
  try {
    await initializeMerchandisingSchema();
  } catch (err) {
    console.error('⚠️ Note: Merchandising schema:', err.message);
  }

  // Only start listening if not in test mode
  if (process.env.NODE_ENV !== 'test') {
    app.listen(PORT, () => {
      console.log(`🚀 E-commerce server is running on port ${PORT}`);
      console.log(`📱 Frontend URL: http://localhost:${PORT}`);
      console.log(`🔗 API Base URL: http://localhost:${PORT}/api`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  }
}

// Start server initialization only when not running tests
if (process.env.NODE_ENV !== 'test') {
  start().catch(err => console.error('❌ Server start error:', err));
}

module.exports = app;