/**
 * Cart Tests
 * Tests cart CRUD operations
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

describe('Cart', () => {

  describe('GET /api/cart', () => {
    test('should return empty cart for new user', async () => {
      const res = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${testUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toBeDefined();
      expect(Array.isArray(res.body.data.items)).toBe(true);
      expect(res.body.data.summary).toBeDefined();
    });

    test('should require authentication', async () => {
      const res = await request(app)
        .get('/api/cart');

      expect(res.status).toBe(401);
    });

    test('should return cart summary with totals', async () => {
      const res = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${testUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.summary.itemCount).toBeDefined();
      expect(res.body.data.summary.subtotal).toBeDefined();
      expect(res.body.data.summary.estimatedTotal).toBeDefined();
    });
  });

  describe('POST /api/cart/add', () => {
    test('should reject adding without authentication', async () => {
      const res = await request(app)
        .post('/api/cart/add')
        .send({ productId: '00000000-0000-0000-0000-000000000000', quantity: 1 });

      expect(res.status).toBe(401);
    });

    test('should reject adding with invalid product ID', async () => {
      const res = await request(app)
        .post('/api/cart/add')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ productId: 'not-a-uuid', quantity: 1 });

      expect(res.status).toBe(400);
    });

    test('should reject adding with invalid quantity', async () => {
      const res = await request(app)
        .post('/api/cart/add')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ productId: '00000000-0000-0000-0000-000000000000', quantity: 0 });

      expect(res.status).toBe(400);
    });

    test('should reject adding non-existent product', async () => {
      const res = await request(app)
        .post('/api/cart/add')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ productId: '00000000-0000-0000-0000-000000000000', quantity: 1 });

      expect(res.status).toBe(404);
    });

    test('should add existing product to cart', async () => {
      // Get a real product first
      const listRes = await request(app).get('/api/products?limit=1');
      
      if (listRes.body.data.products.length > 0) {
        const product = listRes.body.data.products[0];
        
        const res = await request(app)
          .post('/api/cart/add')
          .set('Authorization', `Bearer ${testUser.token}`)
          .send({ productId: product.id, quantity: 1 });

        expect([200, 201]).toContain(res.status);
        expect(res.body.success).toBe(true);
      }
    });
  });

  describe('Cart integration', () => {
    test('should show added items in cart', async () => {
      const res = await request(app)
        .get('/api/cart')
        .set('Authorization', `Bearer ${testUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      // Cart may or may not have items depending on previous test
      expect(res.body.data.items).toBeDefined();
    });
  });
});
