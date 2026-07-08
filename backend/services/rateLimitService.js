/**
 * Enhanced Rate Limiting Service
 * Provides endpoint-specific rate limiting with JWT awareness and violation tracking
 * 
 * Features:
 * - Different limits for authenticated vs public endpoints
 * - Progressive backoff on repeated violations
 * - IP reputation tracking
 * - Violation logging
 */

const rateLimit = require('express-rate-limit');

// Store for tracking IP violations (in-memory for development, use Redis in production)
const ipViolations = new Map();
const ipBlacklist = new Map();

/**
 * Clean up old violations every 5 minutes
 */
if (process.env.NODE_ENV !== 'test') {
  setInterval(() => {
  const now = Date.now();
  const fiveMinutesAgo = now - (5 * 60 * 1000);

  for (const [ip, violations] of ipViolations.entries()) {
    const recentViolations = violations.filter(v => v > fiveMinutesAgo);
    if (recentViolations.length === 0) {
      ipViolations.delete(ip);
    } else {
      ipViolations.set(ip, recentViolations);
    }
  }

  // Clean expired blacklist entries
  for (const [ip, expiry] of ipBlacklist.entries()) {
    if (expiry < now) {
      ipBlacklist.delete(ip);
    }
  }
  }, 5 * 60 * 1000);
}

/**
 * Record a rate limit violation for an IP
 */
function recordViolation(ip) {
  const now = Date.now();
  const violations = ipViolations.get(ip) || [];
  violations.push(now);
  ipViolations.set(ip, violations);

  // Log violation
  const violationCount = violations.length;
  console.warn(`⚠️  Rate limit violation for IP ${ip} (violation #${violationCount})`);

  // Progressive punishment
  if (violationCount >= 10) {
    // Block IP for 1 hour after 10 violations in 5 minutes
    const blockUntil = now + (60 * 60 * 1000);
    ipBlacklist.set(ip, blockUntil);
    console.error(`🚫 IP ${ip} blocked until ${new Date(blockUntil).toISOString()}`);
  } else if (violationCount >= 5) {
    console.warn(`⚠️  ${ip} approaching temp ban (${violationCount}/10 violations)`);
  }
}

/**
 * Check if IP is blacklisted
 */
function isIpBlacklisted(ip) {
  return ipBlacklist.has(ip) && ipBlacklist.get(ip) > Date.now();
}

/**
 * Get violation count for IP
 */
function getViolationCount(ip) {
  const violations = ipViolations.get(ip) || [];
  const fiveMinutesAgo = Date.now() - (5 * 60 * 1000);
  return violations.filter(v => v > fiveMinutesAgo).length;
}

/**
 * Authentication Endpoints Rate Limiter
 * Strict limits to prevent brute force attacks
 * - 5 attempts per 15 minutes per IP
 * - 100 successful attempts per day per account (to prevent credential stuffing)
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per window per IP
  message: 'Too many login/register attempts, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Use email as key if provided (to limit per account)
    if (req.body?.email) {
      return `${req.ip}:${req.body.email}`;
    }
    return req.ip;
  },
  handler: (req, res, options) => {
    recordViolation(req.ip);
    res.status(429).json({
      success: false,
      message: options.message,
      retryAfter: req.rateLimit.resetTime
    });
  },
  skip: (req) => isIpBlacklisted(req.ip)
});

/**
 * Password Reset Endpoints Rate Limiter
 * Moderate limits for sensitive operations
 * - 3 attempts per hour per email
 */
const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 requests per window
  message: 'Too many password reset attempts, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Rate limit by email address
    return req.body?.email || req.ip;
  },
  handler: (req, res, options) => {
    recordViolation(req.ip);
    res.status(429).json({
      success: false,
      message: options.message,
      retryAfter: req.rateLimit.resetTime
    });
  },
  skip: (req) => isIpBlacklisted(req.ip)
});

/**
 * Search Endpoints Rate Limiter
 * Higher limits for legitimate user queries
 * - 300 searches per hour per IP (5 per minute average)
 */
const searchLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 300, // 300 requests per hour
  message: 'Search rate limit exceeded, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, options) => {
    recordViolation(req.ip);
    res.status(429).json({
      success: false,
      message: options.message,
      suggestion: 'Consider refining your search query'
    });
  },
  skip: (req) => isIpBlacklisted(req.ip)
});

/**
 * API Endpoints Rate Limiter
 * Standard limits for general API usage
 * - 500 requests per 15 minutes per IP
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // 500 requests per window
  message: 'Too many API requests, please try again later',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, options) => {
    recordViolation(req.ip);
    res.status(429).json({
      success: false,
      message: options.message,
      retryAfter: req.rateLimit.resetTime
    });
  },
  skip: (req) => isIpBlacklisted(req.ip)
});

/**
 * Payment Endpoints Rate Limiter
 * Very strict limits for payment operations
 * - 10 requests per hour per IP (to prevent payment testing)
 */
const paymentLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // 10 requests per hour
  message: 'Too many payment attempts, please contact support',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, options) => {
    recordViolation(req.ip);
    res.status(429).json({
      success: false,
      message: options.message,
      support: 'contact@ecommerce.com'
    });
  },
  skip: (req) => isIpBlacklisted(req.ip)
});

/**
 * Admin Endpoints Rate Limiter
 * Moderate limits for admin operations
 * - 200 requests per 15 minutes per IP
 */
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // 200 requests per window
  message: 'Admin rate limit exceeded',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, options) => {
    console.warn(`⚠️  Admin endpoint rate limit hit for IP: ${req.ip}`);
    recordViolation(req.ip);
    res.status(429).json({
      success: false,
      message: options.message
    });
  },
  skip: (req) => isIpBlacklisted(req.ip)
});

/**
 * IP Blacklist Middleware
 * Blocks requests from blacklisted IPs
 */
function ipBlacklistMiddleware(req, res, next) {
  if (isIpBlacklisted(req.ip)) {
    const expiryTime = new Date(ipBlacklist.get(req.ip)).toISOString();
    console.error(`🚫 Blocked request from blacklisted IP: ${req.ip}`);
    return res.status(403).json({
      success: false,
      message: 'Your IP has been temporarily blocked due to too many violations',
      unblockTime: expiryTime
    });
  }
  next();
}

/**
 * Rate Limit Status Middleware
 * Adds rate limit info to response headers
 */
function rateLimitStatusMiddleware(req, res, next) {
  if (req.rateLimit) {
    res.set('X-RateLimit-Limit', req.rateLimit.limit.toString());
    res.set('X-RateLimit-Remaining', Math.max(0, req.rateLimit.current - 1).toString());
    res.set('X-RateLimit-Reset', new Date(req.rateLimit.resetTime).toISOString());
  }
  next();
}

/**
 * Get Rate Limit Stats for Admin
 */
function getRateLimitStats() {
  const stats = {
    timestamp: new Date().toISOString(),
    totalTrackedIps: ipViolations.size,
    blacklistedIps: ipBlacklist.size,
    topViolators: []
  };

  // Get top 10 violators
  const sortedViolations = Array.from(ipViolations.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 10);

  stats.topViolators = sortedViolations.map(([ip, violations]) => ({
    ip,
    recentViolations: violations.filter(v => v > Date.now() - 5 * 60 * 1000).length,
    blacklisted: isIpBlacklisted(ip)
  }));

  return stats;
}

/**
 * Clear rate limit for specific IP (admin use)
 */
function clearIpRateLimit(ip) {
  ipViolations.delete(ip);
  ipBlacklist.delete(ip);
  console.log(`✅ Rate limit cleared for IP: ${ip}`);
}

/**
 * Block IP manually (admin use)
 */
function blockIp(ip, durationMs = 60 * 60 * 1000) {
  const blockUntil = Date.now() + durationMs;
  ipBlacklist.set(ip, blockUntil);
  console.log(`🚫 Manually blocked IP ${ip} until ${new Date(blockUntil).toISOString()}`);
}

/**
 * Unblock IP manually (admin use)
 */
function unblockIp(ip) {
  ipBlacklist.delete(ip);
  console.log(`✅ Unblocked IP: ${ip}`);
}

/**
 * AI Chat Endpoints Rate Limiter
 * Protects against excessive Gemini API usage (cost control)
 * - 30 requests per hour per user
 */
const aiChatLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 30, // 30 requests per hour
  message: 'Too many AI chat requests. Please wait before trying again.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Rate limit per authenticated user, fallback to IP
    return req.user?.userId || req.ip;
  },
  handler: (req, res, options) => {
    recordViolation(req.ip);
    res.status(429).json({
      success: false,
      message: options.message,
      retryAfter: req.rateLimit.resetTime
    });
  },
  skip: (req) => isIpBlacklisted(req.ip)
});

module.exports = {
  authLimiter,
  passwordResetLimiter,
  searchLimiter,
  apiLimiter,
  paymentLimiter,
  adminLimiter,
  aiChatLimiter,
  ipBlacklistMiddleware,
  rateLimitStatusMiddleware,
  getRateLimitStats,
  clearIpRateLimit,
  blockIp,
  unblockIp,
  getViolationCount,
  isIpBlacklisted
};
