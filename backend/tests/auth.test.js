/**
 * Authentication Tests
 * Tests registration, login, profile, and validation
 */

const request = require('supertest');
const { getApp, uniqueEmail, createTestUser, cleanupTestUsers } = require('./setup');

let app;

beforeAll(() => {
  app = getApp();
});

afterAll(async () => {
  await cleanupTestUsers();
});

describe('Authentication', () => {

  describe('POST /api/auth/register', () => {
    test('should register a new user with valid data', async () => {
      const email = uniqueEmail();
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          firstName: 'John',
          lastName: 'Doe',
          email,
          password: 'SecurePass123!',
          userType: 'buyer'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(email);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.role).toBe('buyer');
    });

    test('should register a seller user', async () => {
      const email = uniqueEmail();
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          firstName: 'Jane',
          lastName: 'Seller',
          email,
          password: 'SecurePass123!',
          userType: 'seller'
        });

      expect(res.status).toBe(201);
      expect(res.body.data.user.role).toBe('seller');
    });

    test('should reject registration with missing first name', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          lastName: 'Doe',
          email: uniqueEmail(),
          password: 'SecurePass123!',
          userType: 'buyer'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject registration with invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          firstName: 'John',
          lastName: 'Doe',
          email: 'not-an-email',
          password: 'SecurePass123!',
          userType: 'buyer'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject registration with short password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          firstName: 'John',
          lastName: 'Doe',
          email: uniqueEmail(),
          password: '123',
          userType: 'buyer'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject duplicate email registration', async () => {
      const email = uniqueEmail();
      
      // First registration
      await request(app)
        .post('/api/auth/register')
        .send({
          firstName: 'First',
          lastName: 'User',
          email,
          password: 'SecurePass123!',
          userType: 'buyer'
        });

      // Duplicate registration
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          firstName: 'Second',
          lastName: 'User',
          email,
          password: 'SecurePass123!',
          userType: 'buyer'
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('already exists');
    });

    test('should reject invalid userType', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          firstName: 'John',
          lastName: 'Doe',
          email: uniqueEmail(),
          password: 'SecurePass123!',
          userType: 'admin' // not allowed
        });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/auth/login', () => {
    let testEmail;
    const testPassword = 'LoginTest123!';

    beforeAll(async () => {
      testEmail = uniqueEmail();
      await request(app)
        .post('/api/auth/register')
        .send({
          firstName: 'Login',
          lastName: 'Test',
          email: testEmail,
          password: testPassword,
          userType: 'buyer'
        });
    });

    test('should login with valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: testEmail, password: testPassword });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.email).toBe(testEmail);
    });

    test('should reject login with wrong password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: testEmail, password: 'WrongPassword!' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('should reject login with non-existent email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nonexistent@test.com', password: testPassword });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    test('should reject login with missing email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ password: testPassword });

      expect(res.status).toBe(400);
    });

    test('should reject login with missing password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: testEmail });

      expect(res.status).toBe(400);
    });

    test('should set auth cookie on login', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: testEmail, password: testPassword });

      expect(res.status).toBe(200);
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies.some(c => c.includes('auth_token'))).toBe(true);
    });
  });

  describe('GET /api/auth/profile', () => {
    let testUser;

    beforeAll(async () => {
      testUser = await createTestUser();
    });

    test('should return user profile with valid token', async () => {
      const res = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${testUser.token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(testUser.email);
      expect(res.body.data.user.firstName).toBeDefined();
    });

    test('should reject profile request without token', async () => {
      const res = await request(app)
        .get('/api/auth/profile');

      expect(res.status).toBe(401);
    });

    test('should reject profile request with invalid token', async () => {
      const res = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', 'Bearer invalid_token_here');

      expect(res.status).toBe(401);
    });
  });
});
