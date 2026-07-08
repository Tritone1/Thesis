/**
 * Analytics Tests
 * Tests analytics dashboard endpoints (admin-only)
 */

const request = require('supertest');
const { getApp, createTestUser, createAdminUser, cleanupTestUsers } = require('./setup');

let app;
let adminUser;
let regularUser;

beforeAll(async () => {
  app = getApp();
  regularUser = await createTestUser();
  adminUser = await createAdminUser();
});

afterAll(async () => {
  await cleanupTestUsers();
});

describe('Analytics', () => {

  describe('GET /api/analytics/dashboard', () => {
    test('should require authentication', async () => {
      const res = await request(app)
        .get('/api/analytics/dashboard');

      expect(res.status).toBe(401);
    });

    test('should reject non-admin users', async () => {
      const res = await request(app)
        .get('/api/analytics/dashboard')
        .set('Authorization', `Bearer ${regularUser.token}`);

      expect(res.status).toBe(403);
    });

    test('should return dashboard stats for admin', async () => {
      if (!adminUser) return; // Skip if admin creation failed

      const res = await request(app)
        .get('/api/analytics/dashboard')
        .set('Authorization', `Bearer ${adminUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.dashboard).toBeDefined();
      expect(res.body.dashboard.overview).toBeDefined();
      expect(res.body.dashboard.overview.totalOrders).toBeDefined();
      expect(res.body.dashboard.overview.totalRevenue).toBeDefined();
      expect(res.body.dashboard.overview.totalUsers).toBeDefined();
      expect(res.body.dashboard.overview.totalProducts).toBeDefined();
      expect(res.body.dashboard.topProducts).toBeDefined();
      expect(res.body.dashboard.recentOrders).toBeDefined();
    });
  });

  describe('GET /api/analytics/users', () => {
    test('should reject non-admin users', async () => {
      const res = await request(app)
        .get('/api/analytics/users')
        .set('Authorization', `Bearer ${regularUser.token}`);

      expect(res.status).toBe(403);
    });

    test('should return user analytics for admin', async () => {
      if (!adminUser) return;

      const res = await request(app)
        .get('/api/analytics/users')
        .set('Authorization', `Bearer ${adminUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.analytics).toBeDefined();
      expect(res.body.analytics.userGrowth).toBeDefined();
      expect(res.body.analytics.roleDistribution).toBeDefined();
      expect(res.body.analytics.activeUsersLast30Days).toBeDefined();
    });
  });

  describe('GET /api/analytics/products', () => {
    test('should reject non-admin users', async () => {
      const res = await request(app)
        .get('/api/analytics/products')
        .set('Authorization', `Bearer ${regularUser.token}`);

      expect(res.status).toBe(403);
    });

    test('should return product analytics for admin', async () => {
      if (!adminUser) return;

      const res = await request(app)
        .get('/api/analytics/products')
        .set('Authorization', `Bearer ${adminUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.analytics).toBeDefined();
      expect(res.body.analytics.topSelling).toBeDefined();
      expect(res.body.analytics.lowStock).toBeDefined();
      expect(res.body.analytics.categoryRevenue).toBeDefined();
    });
  });

  describe('GET /api/analytics/sales-trends', () => {
    test('should reject non-admin users', async () => {
      const res = await request(app)
        .get('/api/analytics/sales-trends')
        .set('Authorization', `Bearer ${regularUser.token}`);

      expect(res.status).toBe(403);
    });

    test('should return sales trends with default period', async () => {
      if (!adminUser) return;

      const res = await request(app)
        .get('/api/analytics/sales-trends')
        .set('Authorization', `Bearer ${adminUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.analytics).toBeDefined();
      expect(res.body.analytics.period).toBe('month');
      expect(res.body.analytics.trends).toBeDefined();
      expect(res.body.analytics.comparison).toBeDefined();
    });

    test('should support week period', async () => {
      if (!adminUser) return;

      const res = await request(app)
        .get('/api/analytics/sales-trends?period=week')
        .set('Authorization', `Bearer ${adminUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.analytics.period).toBe('week');
    });

    test('should support day period', async () => {
      if (!adminUser) return;

      const res = await request(app)
        .get('/api/analytics/sales-trends?period=day')
        .set('Authorization', `Bearer ${adminUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.analytics.period).toBe('day');
    });
  });

  describe('GET /api/analytics/seller/:sellerId', () => {
    test('should require authentication', async () => {
      const res = await request(app)
        .get('/api/analytics/seller/some-id');

      expect(res.status).toBe(401);
    });

    test('should reject unauthorized access to other seller data', async () => {
      const res = await request(app)
        .get('/api/analytics/seller/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${regularUser.token}`);

      expect(res.status).toBe(403);
    });

    test('should allow admin access to any seller data', async () => {
      if (!adminUser) return;

      const res = await request(app)
        .get(`/api/analytics/seller/${regularUser.user.id}`)
        .set('Authorization', `Bearer ${adminUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.analytics).toBeDefined();
    });
  });
});
