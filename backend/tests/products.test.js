/**
 * Products Tests
 * Tests product listing, filtering, and detail endpoints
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

describe('Products', () => {

  describe('GET /api/products', () => {
    test('should return paginated product list', async () => {
      const res = await request(app)
        .get('/api/products');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.products).toBeDefined();
      expect(Array.isArray(res.body.data.products)).toBe(true);
      expect(res.body.data.pagination).toBeDefined();
      expect(res.body.data.pagination.page).toBe(1);
    });

    test('should support pagination parameters', async () => {
      const res = await request(app)
        .get('/api/products?page=1&limit=5');

      expect(res.status).toBe(200);
      expect(res.body.data.pagination.limit).toBe(5);
      expect(res.body.data.products.length).toBeLessThanOrEqual(5);
    });

    test('should support search filtering', async () => {
      const res = await request(app)
        .get('/api/products?search=test');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.products).toBeDefined();
    });

    test('should support price range filtering', async () => {
      const res = await request(app)
        .get('/api/products?minPrice=10&maxPrice=100');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      
      // All returned products should be within price range
      res.body.data.products.forEach(product => {
        expect(parseFloat(product.price)).toBeGreaterThanOrEqual(10);
        expect(parseFloat(product.price)).toBeLessThanOrEqual(100);
      });
    });

    test('should support sort ordering', async () => {
      const res = await request(app)
        .get('/api/products?sortBy=price&sortOrder=asc');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should cap limit at 50', async () => {
      const res = await request(app)
        .get('/api/products?limit=100');

      expect(res.status).toBe(200);
      expect(res.body.data.products.length).toBeLessThanOrEqual(50);
    });
  });

  describe('GET /api/products/featured', () => {
    test('should return featured products', async () => {
      const res = await request(app)
        .get('/api/products/featured');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.products).toBeDefined();
      expect(Array.isArray(res.body.data.products)).toBe(true);
    });

    test('should respect limit parameter', async () => {
      const res = await request(app)
        .get('/api/products/featured?limit=3');

      expect(res.status).toBe(200);
      expect(res.body.data.products.length).toBeLessThanOrEqual(3);
    });
  });

  describe('GET /api/products/:identifier', () => {
    test('should return 404 for non-existent product', async () => {
      const res = await request(app)
        .get('/api/products/00000000-0000-0000-0000-000000000000');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    test('should return product by valid slug or id', async () => {
      // First get a product from the list
      const listRes = await request(app).get('/api/products?limit=1');
      
      if (listRes.body.data.products.length > 0) {
        const product = listRes.body.data.products[0];
        const identifier = product.slug || product.id;
        
        const res = await request(app)
          .get(`/api/products/${identifier}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.product).toBeDefined();
      }
    });
  });
});
