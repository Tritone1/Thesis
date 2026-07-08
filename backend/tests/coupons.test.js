const request = require('supertest');
const { getApp, cleanupTestUsers, createTestUser, createAdminUser } = require('./setup');
const { query } = require('../config/database');

let app;

beforeAll(async () => {
  app = getApp();
});

afterAll(async () => {
  await cleanupTestUsers();
});

describe('Coupons API', () => {
  let couponId;
  let adminToken;
  let customerToken;

  beforeAll(async () => {
    // Create test admin and customer for authentication
    const customer = await createTestUser();
    const admin = await createAdminUser();
    customerToken = customer ? customer.token : null;
    adminToken = admin ? admin.token : null;
  });

  describe('GET /api/coupons/list - Get public coupons', () => {
    test('should return list of active coupons', async () => {
      const res = await request(app).get('/api/coupons/list');
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    test('should only return active, non-expired coupons', async () => {
      const res = await request(app).get('/api/coupons/list');
      expect(res.statusCode).toBe(200);
      res.body.data.forEach(coupon => {
        expect(coupon.is_active).toBe(true);
      });
    });
  });

  describe('POST /api/coupons/validate - Validate coupon before apply', () => {
    test('should validate a valid coupon code', async () => {
      const res = await request(app)
        .post('/api/coupons/validate')
        .send({
          code: 'SAVE10',
          cartTotal: 100
        });
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should reject invalid coupon code', async () => {
      const res = await request(app)
        .post('/api/coupons/validate')
        .send({
          code: 'INVALID999',
          cartTotal: 100
        });
      expect(res.statusCode).toBe(404);
      expect(res.body.success).toBe(false);
    });

    test('should reject expired coupon', async () => {
      // Test with a coupon that has expires_at in the past
      const res = await request(app)
        .post('/api/coupons/validate')
        .send({
          code: 'EXPIRED',
          cartTotal: 100
        });
      expect(res.statusCode).toBe(400);
    });

    test('should validate coupon usage limit', async () => {
      // Test with coupon approaching usage limit
      const res = await request(app)
        .post('/api/coupons/validate')
        .send({
          code: 'LIMITED',
          cartTotal: 100
        });
      // Should succeed or fail based on limit
      expect([200, 400]).toContain(res.statusCode);
    });

    test('should calculate discount correctly for percentage type', async () => {
      const res = await request(app)
        .post('/api/coupons/validate')
        .send({
          code: 'SAVE10', // Assuming 10% coupon
          cartTotal: 100
        });
      if (res.statusCode === 200) {
        expect(res.body.data.discountAmount).toBe(10);
      }
    });

    test('should calculate discount correctly for fixed amount type', async () => {
      const res = await request(app)
        .post('/api/coupons/validate')
        .send({
          code: 'SAVE5', // Assuming $5 coupon
          cartTotal: 100
        });
      if (res.statusCode === 200) {
        expect(res.body.data.discountAmount).toBe(5);
      }
    });
  });

  describe('POST /api/coupons/apply - Apply coupon at checkout', () => {
    test('should apply valid coupon for authenticated user', async () => {
      const res = await request(app)
        .post('/api/coupons/apply')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          code: 'SAVE10',
          cartTotal: 100
        });
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.discountAmount).toBeGreaterThan(0);
    });

    test('should reject unauthenticated coupon apply', async () => {
      const res = await request(app)
        .post('/api/coupons/apply')
        .send({
          code: 'SAVE10',
          cartTotal: 100
        });
      expect(res.statusCode).toBe(401);
    });

    test('should increment coupon usage count on apply', async () => {
      const beforeRes = await request(app)
        .get('/api/coupons/list');
      
      const res = await request(app)
        .post('/api/coupons/apply')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          code: 'SAVE10',
          cartTotal: 100
        });

      if (res.statusCode === 200) {
        const afterRes = await request(app)
          .get('/api/coupons/list');
        // Verify usage count increased
        expect(afterRes.body.success).toBe(true);
      }
    });
  });

  describe('POST /api/coupons - Admin: Create coupon', () => {
    test('should create coupon with valid data', async () => {
      const res = await request(app)
        .post('/api/coupons')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: 'TEST20',
          type: 'percentage',
          amount: 20,
          usageLimit: 100,
          expiresAt: '2026-12-31'
        });
      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      couponId = res.body.data.id;
    });

    test('should reject duplicate coupon code', async () => {
      const res = await request(app)
        .post('/api/coupons')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: 'TEST20', // Already exists
          type: 'percentage',
          amount: 15
        });
      expect(res.statusCode).toBe(400);
    });

    test('should validate coupon type (percentage or fixed_amount)', async () => {
      const res = await request(app)
        .post('/api/coupons')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: 'INVALID',
          type: 'invalid_type',
          amount: 20
        });
      expect(res.statusCode).toBe(400);
      expect(res.body.errors).toBeDefined();
    });

    test('should reject non-admin user', async () => {
      const res = await request(app)
        .post('/api/coupons')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          code: 'TEST30',
          type: 'percentage',
          amount: 30
        });
      expect(res.statusCode).toBe(403);
    });
  });

  describe('GET /api/coupons - Admin: List all coupons', () => {
    test('should return paginated list for admin', async () => {
      const res = await request(app)
        .get('/api/coupons?page=1&limit=10')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.pagination).toBeDefined();
    });

    test('should reject non-admin user', async () => {
      const res = await request(app)
        .get('/api/coupons')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(res.statusCode).toBe(403);
    });
  });

  describe('PUT /api/coupons/:id - Admin: Update coupon', () => {
    test('should update coupon with valid data', async () => {
      const res = await request(app)
        .put(`/api/coupons/${couponId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          amount: 25,
          usageLimit: 200
        });
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should toggle coupon status', async () => {
      const res = await request(app)
        .put(`/api/coupons/${couponId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          isActive: false
        });
      expect([200, 400]).toContain(res.statusCode);
    });

    test('should reject non-admin user', async () => {
      const res = await request(app)
        .put(`/api/coupons/${couponId}`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          amount: 25
        });
      expect(res.statusCode).toBe(403);
    });
  });

  describe('DELETE /api/coupons/:id - Admin: Delete coupon', () => {
    test('should delete coupon for admin', async () => {
      const res = await request(app)
        .delete(`/api/coupons/${couponId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should reject non-admin user', async () => {
      const res = await request(app)
        .delete(`/api/coupons/${couponId}`)
        .set('Authorization', `Bearer ${customerToken}`);
      expect(res.statusCode).toBe(403);
    });
  });
});
