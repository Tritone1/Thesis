/**
 * AI Chat Tests
 * Tests AI chat endpoints with input validation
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

describe('AI Chat', () => {

  describe('POST /api/ai-chat/message', () => {
    test('should require authentication', async () => {
      const res = await request(app)
        .post('/api/ai-chat/message')
        .send({ message: 'Hello', conversationId: 'test123' });

      expect(res.status).toBe(401);
    });

    test('should process a valid message', async () => {
      const res = await request(app)
        .post('/api/ai-chat/message')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ message: 'Hello, I need help finding shoes' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBeDefined();
      expect(res.body.conversationId).toBeDefined();
    });

    test('should reject empty message', async () => {
      const res = await request(app)
        .post('/api/ai-chat/message')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ message: '' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject message exceeding max length', async () => {
      const longMessage = 'a'.repeat(2001);
      const res = await request(app)
        .post('/api/ai-chat/message')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ message: longMessage });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should return recommended products when relevant', async () => {
      const res = await request(app)
        .post('/api/ai-chat/message')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ message: 'I need sneakers for running' });

      expect(res.status).toBe(200);
      expect(res.body.products).toBeDefined();
      expect(Array.isArray(res.body.products)).toBe(true);
    });

    test('should maintain conversation context', async () => {
      // First message
      const res1 = await request(app)
        .post('/api/ai-chat/message')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ message: 'I want to buy a jacket' });

      expect(res1.status).toBe(200);
      const convId = res1.body.conversationId;

      // Follow-up in same conversation
      const res2 = await request(app)
        .post('/api/ai-chat/message')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ message: 'What about a matching shirt?', conversationId: convId });

      expect(res2.status).toBe(200);
      expect(res2.body.conversationId).toBe(convId);
    });
  });

  describe('POST /api/ai-chat/size-prediction', () => {
    test('should require authentication', async () => {
      const res = await request(app)
        .post('/api/ai-chat/size-prediction')
        .send({ height: 175, weight: 70 });

      expect(res.status).toBe(401);
    });

    test('should reject invalid height', async () => {
      const res = await request(app)
        .post('/api/ai-chat/size-prediction')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ height: 'abc', weight: 70 });

      expect(res.status).toBe(400);
    });

    test('should reject out-of-range height', async () => {
      const res = await request(app)
        .post('/api/ai-chat/size-prediction')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ height: 500, weight: 70 });

      expect(res.status).toBe(400);
    });

    test('should reject invalid weight', async () => {
      const res = await request(app)
        .post('/api/ai-chat/size-prediction')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ height: 175, weight: 'abc' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/ai-chat/budget-planner', () => {
    test('should reject missing budget', async () => {
      const res = await request(app)
        .post('/api/ai-chat/budget-planner')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ occasion: 'wedding' });

      expect(res.status).toBe(400);
    });

    test('should reject negative budget', async () => {
      const res = await request(app)
        .post('/api/ai-chat/budget-planner')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ totalBudget: -50, occasion: 'party' });

      expect(res.status).toBe(400);
    });

    test('should reject missing occasion', async () => {
      const res = await request(app)
        .post('/api/ai-chat/budget-planner')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ totalBudget: 200 });

      expect(res.status).toBe(400);
    });

    test('should scope date night recommendations to fashion categories', async () => {
      const res = await request(app)
        .post('/api/ai-chat/budget-planner')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({
          totalBudget: 500,
          occasion: 'date night',
          preferences: 'comfortable and stylish'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.recommendedCategories).toEqual(
        expect.arrayContaining(['Fashion'])
      );
      expect((res.body.recommendedProducts || []).every(product =>
        ['Fashion', 'Clothing', 'Apparel', 'Jewelry'].includes(product.category)
      )).toBe(true);
    });

    test('should scope work recommendations to office categories', async () => {
      const res = await request(app)
        .post('/api/ai-chat/budget-planner')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({
          totalBudget: 500,
          occasion: 'work',
          preferences: 'focused and organized'
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.recommendedCategories).toEqual(
        expect.arrayContaining(['Office Supplies'])
      );
      expect((res.body.recommendedProducts || []).every(product =>
        ['Office Supplies', 'Office', 'Stationery'].includes(product.category)
      )).toBe(true);
    });
  });

  describe('POST /api/ai-chat/style-match', () => {
    test('should reject empty style description', async () => {
      const res = await request(app)
        .post('/api/ai-chat/style-match')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ styleDescription: '' });

      expect(res.status).toBe(400);
    });

    test('should reject overly long style description', async () => {
      const res = await request(app)
        .post('/api/ai-chat/style-match')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ styleDescription: 'a'.repeat(501), budget: 100 });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/ai-chat/clear-history', () => {
    test('should clear conversation history', async () => {
      // Create a conversation first
      const chatRes = await request(app)
        .post('/api/ai-chat/message')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ message: 'Hello for clearing test' });

      const convId = chatRes.body.conversationId;

      // Clear it
      const res = await request(app)
        .post('/api/ai-chat/clear-history')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ conversationId: convId });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should handle clearing non-existent conversation', async () => {
      const res = await request(app)
        .post('/api/ai-chat/clear-history')
        .set('Authorization', `Bearer ${testUser.token}`)
        .send({ conversationId: 'nonexistent' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('GET /api/ai-chat/conversations', () => {
    test('should require authentication', async () => {
      const res = await request(app)
        .get('/api/ai-chat/conversations');

      expect(res.status).toBe(401);
    });

    test('should return user conversations', async () => {
      const res = await request(app)
        .get('/api/ai-chat/conversations')
        .set('Authorization', `Bearer ${testUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.conversations).toBeDefined();
      expect(Array.isArray(res.body.conversations)).toBe(true);
    });
  });
});
