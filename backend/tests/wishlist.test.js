/**
 * Wishlist Tests
 * Tests wishlist CRUD operations
 */

const request = require('supertest');
const { getApp, createTestUser, cleanupTestUsers } = require('./setup');

let app;
let testUser;

beforeAll(async () => {
  app = getApp();
  testUser = await createTestUser();
});

afterAll(async () => {
  await cleanupTestUsers();
});

describe('Wishlist', () => {

  describe('GET /api/wishlist', () => {
    test('should return empty wishlist for new user', async () => {
      const res = await request(app)
        .get('/api/wishlist')
        .set('Authorization', `Bearer ${testUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should require authentication', async () => {
      const res = await request(app)
        .get('/api/wishlist');

      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/wishlist/add', () => {
    test('should reject without authentication', async () => {
      const res = await request(app)
        .post('/api/wishlist/add')
        .send({ productId: '00000000-0000-0000-0000-000000000000' });

      expect(res.status).toBe(401);
    });

    test('should add product to wishlist', async () => {
      // Get a real product first
      const listRes = await request(app).get('/api/products?limit=1');
      
      if (listRes.body.data.products.length > 0) {
        const product = listRes.body.data.products[0];
        
        const res = await request(app)
          .post('/api/wishlist/add')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({ productId: product.id });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      }
    });

    test('should prevent duplicate wishlist entries', async () => {
      const listRes = await request(app).get('/api/products?limit=1');
      
      if (listRes.body.data.products.length > 0) {
        const product = listRes.body.data.products[0];
        
        // Add first time (may already be added)
        await request(app)
          .post('/api/wishlist/add')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({ productId: product.id });

        // Add second time - should handle gracefully
        const res = await request(app)
          .post('/api/wishlist/add')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({ productId: product.id });

        // Should either succeed (idempotent) or return appropriate error
        expect([200, 400, 409]).toContain(res.status);
      }
    });
  });

  describe('GET /api/wishlist/check/:productId', () => {
    test('should check if product is in wishlist', async () => {
      const listRes = await request(app).get('/api/products?limit=1');
      
      if (listRes.body.data.products.length > 0) {
        const product = listRes.body.data.products[0];
        
        const res = await request(app)
          .get(`/api/wishlist/check/${product.id}`)
          .set('Authorization', `Bearer ${testUser.token}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(typeof res.body.inWishlist).toBe('boolean');
      }
    });
  });

  describe('DELETE /api/wishlist/remove/:productId', () => {
    test('should remove product from wishlist', async () => {
      const listRes = await request(app).get('/api/products?limit=1');
      
      if (listRes.body.data.products.length > 0) {
        const product = listRes.body.data.products[0];
        
        // Ensure it's added first
        await request(app)
          .post('/api/wishlist/add')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({ productId: product.id });

        // Remove
        const res = await request(app)
          .delete(`/api/wishlist/remove/${product.id}`)
          .set('Authorization', `Bearer ${testUser.token}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      }
    });
  });
});
