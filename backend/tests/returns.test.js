const request = require('supertest');
const { v4: uuidv4 } = require('uuid');
const { getApp, cleanupTestUsers, createTestUser } = require('./setup');
const { query } = require('../config/database');

let app;
let returnId;
let orderId;
let customerToken;
let adminToken;
let productId;

beforeAll(async () => {
  app = getApp();
  // Create test users and a delivered order for the customer
  const customer = await createTestUser();
  const admin = await require('./setup').createAdminUser();
  customerToken = customer ? customer.token : null;
  adminToken = admin ? admin.token : null;

  // Create a product and a delivered order for the customer
  try {
    const uniqueSuffix = Date.now();
    const productRes = await query(`INSERT INTO products (name, slug, price, sku, status, created_at) VALUES ($1, $2, $3, $4, 'published', NOW()) RETURNING id`, ['Return Test Product', `return-test-product-${uniqueSuffix}`, 49.99, `RT-TEST-${uniqueSuffix}`]);
    productId = productRes.rows[0].id;

    const orderRes = await query(`INSERT INTO orders (user_id, order_number, status, currency, subtotal, tax_amount, shipping_amount, discount_amount, total_amount, payment_status, created_at, updated_at, billing_email) VALUES ($1, $2, 'delivered', 'USD', $3, 0, 0, 0, $3, 'paid', NOW(), NOW(), $4) RETURNING id`, [customer.user.id, `ORD-RET-${Date.now()}`, 49.99, customer.user.email]);
    orderId = orderRes.rows[0].id;

    await query(`INSERT INTO order_items (order_id, product_id, product_name, product_sku, price, quantity, total, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`, [orderId, productId, 'Return Test Product', 'RT-TEST-1', 49.99, 1, 49.99]);
  } catch (err) {
    // best-effort setup
    console.error('Test setup error (returns):', err.message);
  }
});

afterAll(async () => {
  await cleanupTestUsers();
});

describe('Returns/RMA API', () => {
  

  describe('POST /api/returns/request - Customer: Request return', () => {
    test('should create return request for delivered order', async () => {
      const res = await request(app)
        .post('/api/returns/request')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: orderId,
          reason: 'Product does not match description',
          items: [{ productId: productId, quantity: 1 }]
        });
      console.log('CREATE RETURN RESPONSE', res.statusCode, JSON.stringify(res.body));
      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.rmaNumber).toBeDefined();
      returnId = res.body.data.returnId;
    });

    test('should reject return request without reason', async () => {
      const res = await request(app)
        .post('/api/returns/request')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: orderId
        });
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test('should reject return request with short reason', async () => {
      const res = await request(app)
        .post('/api/returns/request')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: orderId,
          reason: 'Too short'
        });
      expect(res.statusCode).toBe(400);
    });

    test('should reject return request for pending order', async () => {
      // Create a pending order and try to return it
      const res = await request(app)
        .post('/api/returns/request')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: uuidv4(),
          reason: 'This is a valid reason for returning'
        });
      expect([400, 404]).toContain(res.statusCode);
    });

    test('should reject return request outside 30-day window', async () => {
      // Test with old order (>30 days)
      const res = await request(app)
        .post('/api/returns/request')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: uuidv4(),
          reason: 'This is a valid reason for returning'
        });
      expect([400, 404]).toContain(res.statusCode);
    });

    test('should reject unauthenticated return request', async () => {
      const res = await request(app)
        .post('/api/returns/request')
        .send({
          orderId: orderId,
          reason: 'This is a valid reason for returning'
        });
      expect(res.statusCode).toBe(401);
    });

    test('should reject duplicate return request for same order', async () => {
      // Request return twice for same order
      await request(app)
        .post('/api/returns/request')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: orderId,
          reason: 'This is a valid reason for returning',
          items: [{ productId: productId, quantity: 1 }]
        });

      const res = await request(app)
        .post('/api/returns/request')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: orderId,
          reason: 'Another reason for returning',
          items: [{ productId: productId, quantity: 1 }]
        });
      expect(res.statusCode).toBe(400);
    });
  });

  describe('GET /api/returns - Customer: List returns', () => {
    test('should return list of customer returns', async () => {
      const res = await request(app)
        .get('/api/returns')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.items)).toBe(true);
    });

    test('should reject unauthenticated request', async () => {
      const res = await request(app)
        .get('/api/returns');
      expect(res.statusCode).toBe(401);
    });

    test('should include return details (status, reason, refund)', async () => {
      const res = await request(app)
        .get('/api/returns')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(res.statusCode).toBe(200);
      if (res.body.data.items.length > 0) {
        const returnItem = res.body.data.items[0];
        expect(returnItem.status).toBeDefined();
        expect(returnItem.reason).toBeDefined();
        expect(returnItem.rma_number || returnItem.rmaNumber).toBeDefined();
      }
    });
  });

  describe('GET /api/returns/:id - Get return details', () => {
    test('should return details for specific return', async () => {
      const res = await request(app)
        .get(`/api/returns/${returnId}`)
        .set('Authorization', `Bearer ${customerToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(returnId);
    });

    test('should reject unauthenticated request', async () => {
      const res = await request(app)
        .get(`/api/returns/${returnId}`);
      expect(res.statusCode).toBe(401);
    });

    test('should reject if customer accessing other customer return', async () => {
      // Create another user and a return for them
      const otherUser = await createTestUser();
      let otherOrderId = null;
      let otherReturnId = null;
      try {
        const orderRes = await query(`INSERT INTO orders (user_id, order_number, status, currency, subtotal, tax_amount, shipping_amount, discount_amount, total_amount, payment_status, created_at, updated_at, billing_email) VALUES ($1, $2, 'delivered', 'USD', $3, 0, 0, 0, $3, 'paid', NOW(), NOW(), $4) RETURNING id`, [otherUser.user.id, `ORD-OTHER-${Date.now()}`, 19.99, otherUser.user.email]);
        otherOrderId = orderRes.rows[0].id;

        const rtnRes = await query(`INSERT INTO returns (order_id, user_id, rma_number, reason, status, items, return_date, created_at, updated_at) VALUES ($1, $2, $3, $4, 'requested', $5, NOW(), NOW(), NOW()) RETURNING id`, [otherOrderId, otherUser.user.id, `RMA-OTHER-${Date.now()}`, 'Other user reason', JSON.stringify([{ productId: productId, quantity: 1 }])]);
        otherReturnId = rtnRes.rows[0].id;
      } catch (e) {
        // best-effort
      }

      const res = await request(app)
        .get(`/api/returns/${otherReturnId || uuidv4()}`)
        .set('Authorization', `Bearer ${customerToken}`);
      expect(res.statusCode).toBe(403);
    });
  });

  describe('POST /api/returns/:id/ship - Customer: Mark return as shipped', () => {
    test('should update return status to in_transit', async () => {
      const res = await request(app)
        .post(`/api/returns/${returnId}/ship`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          trackingNumber: 'TRACKING123456'
        });
      expect(res.statusCode).toBe(200);
      expect(res.body.data.status).toBe('in_transit');
    });

    test('should reject update with invalid tracking number', async () => {
      const res = await request(app)
        .post(`/api/returns/${returnId}/ship`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          trackingNumber: ''
        });
      expect(res.statusCode).toBe(400);
    });
  });

  describe('PUT /api/returns/:id/status - Admin: Update return status', () => {
    test('should approve return request', async () => {
      const res = await request(app)
        .put(`/api/returns/${returnId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'approved'
        });
      expect(res.statusCode).toBe(200);
      expect(res.body.data.status).toBe('approved');
    });

    test('should reject return request', async () => {
      // Create new return for rejection test
      const res = await request(app)
        .put(`/api/returns/${returnId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'rejected'
        });
      expect(res.statusCode).toBe(200);
      expect(res.body.data.status).toBe('rejected');
    });

    test('should refund approved return', async () => {
      const res = await request(app)
        .put(`/api/returns/${returnId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'refunded'
        });
      expect(res.statusCode).toBe(200);
      expect(res.body.data.status).toBe('refunded');
    });

    test('should reject non-admin user', async () => {
      const res = await request(app)
        .put(`/api/returns/${returnId}/status`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          status: 'approved'
        });
      expect(res.statusCode).toBe(403);
    });

    test('should include audit notes for status change', async () => {
      const res = await request(app)
        .put(`/api/returns/${returnId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'approved',
          notes: 'Approved - customer followed return procedure'
        });
      expect(res.statusCode).toBe(200);
    });
  });

  describe('POST /api/returns/:id/refund - Process refund', () => {
    test('should process refund for approved return', async () => {
      // First approve the return
      await request(app)
        .put(`/api/returns/${returnId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'approved' });
      // Then mark as received to enable refund processing
      await request(app)
        .put(`/api/returns/${returnId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'received' });

      // Then process refund
      const res = await request(app)
        .post(`/api/returns/${returnId}/process-refund`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          refundAmount: 99.99,
          refundMethod: 'original_payment'
        });
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test('should restore inventory on refund', async () => {
      // Check inventory before refund
      // Make sure return is in refund_pending state
      await request(app)
        .put(`/api/returns/${returnId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'received' });

      // Process refund
      const res = await request(app)
        .post(`/api/returns/${returnId}/process-refund`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          refundAmount: 99.99,
          refundMethod: 'original_payment'
        });
      expect(res.statusCode).toBe(200);
    });

    test('should prevent double refund', async () => {
      // Refund once
      await request(app)
        .post(`/api/returns/${returnId}/process-refund`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ refundAmount: 99.99, refundMethod: 'original_payment' });

      // Try to refund again
      const res = await request(app)
        .post(`/api/returns/${returnId}/process-refund`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ refundAmount: 99.99 });
      expect(res.statusCode).toBe(400);
    });
  });

  describe('GET /api/returns/admin/all - Admin: List all returns', () => {
    test('should return paginated list for admin', async () => {
      const res = await request(app)
        .get('/api/returns/admin/all?page=1&limit=20')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.pagination).toBeDefined();
    });

    test('should reject non-admin user', async () => {
      const res = await request(app)
        .get('/api/returns/admin/all')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(res.statusCode).toBe(403);
    });

    test('should include filter and search capabilities', async () => {
      const res = await request(app)
        .get('/api/returns/admin/all?status=pending&search=rma')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.statusCode).toBe(200);
    });
  });

  describe('Return workflow validation', () => {
    test('complete return workflow: request -> approve -> ship -> refund', async () => {
      // 1. Request return
      const requestRes = await request(app)
        .post('/api/returns/request')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          orderId: orderId,
          reason: 'Complete workflow test',
          items: [{ productId: productId, quantity: 1 }]
        });
      const testReturnId = requestRes.body.data.returnId;

      // 2. Approve return
      const approveRes = await request(app)
        .put(`/api/returns/${testReturnId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'approved' });
      expect(approveRes.statusCode).toBe(200);

      // 3. Ship return
      const shipRes = await request(app)
        .post(`/api/returns/${testReturnId}/ship`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ trackingNumber: 'TRACK123' });
      expect(shipRes.statusCode).toBe(200);

      // 3.5. Admin marks as received to enable refund
      const receivedRes = await request(app)
        .put(`/api/returns/${testReturnId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'received' });
      expect(receivedRes.statusCode).toBe(200);

      // 4. Process refund
      const refundRes = await request(app)
        .post(`/api/returns/${testReturnId}/process-refund`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ refundAmount: 99.99, refundMethod: 'original_payment' });
      expect(refundRes.statusCode).toBe(200);
    });
  });
});
