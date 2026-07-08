/**
 * Health & Security Tests
 * Tests health endpoint, security headers, rate limiting, and error handling
 */

const request = require('supertest');
const { getApp } = require('./setup');

let app;

beforeAll(() => {
  app = getApp();
});

describe('Health & Infrastructure', () => {

  describe('GET /api/health', () => {
    test('should return OK status', async () => {
      const res = await request(app)
        .get('/api/health');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('OK');
      expect(res.body.message).toContain('running');
      expect(res.body.timestamp).toBeDefined();
    });
  });

  describe('404 Handler', () => {
    test('should return 404 for unknown routes', async () => {
      const res = await request(app)
        .get('/api/nonexistent-route');

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('not found');
    });
  });

  describe('Security Headers', () => {
    test('should include security headers', async () => {
      const res = await request(app)
        .get('/api/health');

      // Helmet headers  
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-frame-options']).toBeDefined();
      expect(res.headers['referrer-policy']).toBeDefined();
    });

    test('should not expose X-Powered-By', async () => {
      const res = await request(app)
        .get('/api/health');

      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    test('should include Permissions-Policy', async () => {
      const res = await request(app)
        .get('/api/health');

      expect(res.headers['permissions-policy']).toBeDefined();
    });
  });

  describe('Request Validation', () => {
    test('should accept JSON content type', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send({ email: 'test@test.com', password: 'test' });

      // Should not be a 415 Unsupported Media Type
      expect(res.status).not.toBe(415);
    });
  });
});
