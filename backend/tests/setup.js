/**
 * Test Setup & Utilities
 * Provides shared helpers for all test suites
 */

const request = require('supertest');

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_testing';

// We import app but the IIFE in server.js will try to start the server.
// We need to handle this gracefully.
let app;

const getApp = () => {
  if (!app) {
    app = require('../../backend/server');
  }
  return app;
};

// Generate unique email for each test run
const uniqueEmail = () => `test_${Date.now()}_${Math.random().toString(36).substring(7)}@test.com`;

// Register a test user and return token
async function createTestUser(overrides = {}) {
  const email = overrides.email || uniqueEmail();
  const res = await request(getApp())
    .post('/api/auth/register')
    .send({
      firstName: overrides.firstName || 'Test',
      lastName: overrides.lastName || 'User',
      email,
      password: overrides.password || 'TestPass123!',
      userType: overrides.userType || 'buyer'
    });

  if (res.status === 201) {
    return {
      token: res.body.data.token,
      user: res.body.data.user,
      email,
      password: overrides.password || 'TestPass123!'
    };
  }
  return null;
}

// Create an admin test user (requires manual role update)
async function createAdminUser() {
  const { query } = require('../../backend/config/database');
  const testUser = await createTestUser({ userType: 'buyer' });
  if (testUser) {
    await query('UPDATE users SET role = $1 WHERE id = $2', ['admin', testUser.user.id]);
    // Re-login to get updated token with admin role
    const loginRes = await request(getApp())
      .post('/api/auth/login')
      .send({ email: testUser.email, password: testUser.password });
    
    if (loginRes.status === 200) {
      return {
        token: loginRes.body.data.token,
        user: loginRes.body.data.user,
        email: testUser.email,
        password: testUser.password
      };
    }
  }
  return null;
}

// Cleanup test users by email pattern
async function cleanupTestUsers() {
  try {
    const { query } = require('../../backend/config/database');
    await query("DELETE FROM users WHERE email LIKE 'test_%@test.com'");
  } catch (error) {
    // Silently fail - cleanup is best effort
  }
}

module.exports = {
  getApp,
  uniqueEmail,
  createTestUser,
  createAdminUser,
  cleanupTestUsers
};
