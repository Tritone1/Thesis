/**
 * Gift Cards Database Schema & Service
 */

const { query } = require('../config/database');

/**
 * Initialize gift cards schema
 */
async function initializeGiftCardsSchema() {
  try {
    // Gift cards table
    await query(`
      CREATE TABLE IF NOT EXISTS gift_cards (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        code VARCHAR(50) UNIQUE NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        balance DECIMAL(10, 2) NOT NULL,
        currency VARCHAR(3) DEFAULT 'USD',
        status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'redeemed', 'cancelled', 'expired')),
        purchased_by UUID REFERENCES users(id) ON DELETE SET NULL,
        purchased_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        purchased_email VARCHAR(100),
        redeem_by_date TIMESTAMP WITH TIME ZONE,
        redeemed_by UUID REFERENCES users(id) ON DELETE SET NULL,
        redeemed_at TIMESTAMP WITH TIME ZONE,
        recipient_email VARCHAR(100),
        recipient_name VARCHAR(100),
        message TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await query(`
      CREATE INDEX IF NOT EXISTS idx_gift_cards_code ON gift_cards(code);
    `);

    await query(`
      CREATE INDEX IF NOT EXISTS idx_gift_cards_purchased_by ON gift_cards(purchased_by);
    `);

    await query(`
      CREATE INDEX IF NOT EXISTS idx_gift_cards_redeemed_by ON gift_cards(redeemed_by);
    `);

    await query(`
      CREATE INDEX IF NOT EXISTS idx_gift_cards_status ON gift_cards(status);
    `);

    // Gift card transactions table
    await query(`
      CREATE TABLE IF NOT EXISTS gift_card_transactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        gift_card_id UUID NOT NULL REFERENCES gift_cards(id) ON DELETE CASCADE,
        order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
        amount_used DECIMAL(10, 2) NOT NULL,
        transaction_type VARCHAR(20) CHECK (transaction_type IN ('redemption', 'refund')),
        notes TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await query(`
      CREATE INDEX IF NOT EXISTS idx_gc_transactions_gift_card ON gift_card_transactions(gift_card_id);
    `);

    await query(`
      CREATE INDEX IF NOT EXISTS idx_gc_transactions_order ON gift_card_transactions(order_id);
    `);

    console.log('✅ Gift cards schema initialized');
  } catch (error) {
    console.error('❌ Error initializing gift cards schema:', error.message);
  }
}

/**
 * Generate unique gift card code
 */
function generateGiftCardCode() {
  const prefix = 'GC';
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  const timestamp = Date.now().toString(36).toUpperCase();
  return `${prefix}-${random}-${timestamp}`;
}

/**
 * Create a gift card
 */
async function createGiftCard(amount, purchasedBy, recipientEmail, recipientName, message, redeemByDate) {
  try {
    const code = generateGiftCardCode();
    const purchasedByUser = await query('SELECT email FROM users WHERE id = $1', [purchasedBy]);
    
    const result = await query(
      `INSERT INTO gift_cards (code, amount, balance, purchased_by, purchased_email, recipient_email, recipient_name, message, redeem_by_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [code, amount, amount, purchasedBy, purchasedByUser.rows[0]?.email, recipientEmail, recipientName, message, redeemByDate]
    );

    console.log(`✓ Gift card created: ${code}`);
    return result.rows[0];
  } catch (error) {
    console.error('Error creating gift card:', error.message);
    throw error;
  }
}

/**
 * Get gift card by code
 */
async function getGiftCardByCode(code) {
  try {
    const result = await query(
      'SELECT * FROM gift_cards WHERE code = $1',
      [code]
    );

    return result.rows.length > 0 ? result.rows[0] : null;
  } catch (error) {
    console.error('Error fetching gift card:', error.message);
    throw error;
  }
}

/**
 * Redeem gift card
 */
async function redeemGiftCard(code, amount, orderId, userId) {
  try {
    const giftCard = await getGiftCardByCode(code);

    if (!giftCard) {
      throw new Error('Gift card not found');
    }

    if (giftCard.status !== 'active') {
      throw new Error(`Gift card is ${giftCard.status}`);
    }

    if (giftCard.balance < amount) {
      throw new Error('Insufficient balance on gift card');
    }

    // Check if redemption deadline passed
    if (giftCard.redeem_by_date && new Date(giftCard.redeem_by_date) < new Date()) {
      throw new Error('Gift card has expired');
    }

    const newBalance = giftCard.balance - amount;
    const newStatus = newBalance === 0 ? 'redeemed' : 'active';

    // Update gift card
    await query(
      `UPDATE gift_cards 
       SET balance = $1, status = $2, redeemed_by = $3, redeemed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $4`,
      [newBalance, newStatus, userId, giftCard.id]
    );

    // Create transaction record
    await query(
      `INSERT INTO gift_card_transactions (gift_card_id, order_id, amount_used, transaction_type)
       VALUES ($1, $2, $3, 'redemption')`,
      [giftCard.id, orderId, amount]
    );

    console.log(`✓ Gift card ${code} redeemed: $${amount}`);
    return { success: true, remainingBalance: newBalance };
  } catch (error) {
    console.error('Error redeeming gift card:', error.message);
    throw error;
  }
}

/**
 * Get gift cards purchased by user
 */
async function getPurchasedGiftCards(userId) {
  try {
    const result = await query(
      `SELECT * FROM gift_cards 
       WHERE purchased_by = $1 
       ORDER BY purchased_at DESC`,
      [userId]
    );

    return result.rows;
  } catch (error) {
    console.error('Error fetching purchased gift cards:', error.message);
    throw error;
  }
}

/**
 * Get gift cards received by user
 */
async function getReceivedGiftCards(email) {
  try {
    const result = await query(
      `SELECT * FROM gift_cards 
       WHERE recipient_email = $1 AND status IN ('active', 'redeemed')
       ORDER BY purchased_at DESC`,
      [email]
    );

    return result.rows;
  } catch (error) {
    console.error('Error fetching received gift cards:', error.message);
    throw error;
  }
}

/**
 * Check gift card balance
 */
async function checkGiftCardBalance(code) {
  try {
    const giftCard = await getGiftCardByCode(code);

    if (!giftCard) {
      throw new Error('Gift card not found');
    }

    return {
      code: giftCard.code,
      balance: parseFloat(giftCard.balance),
      status: giftCard.status,
      expiration: giftCard.redeem_by_date
    };
  } catch (error) {
    console.error('Error checking balance:', error.message);
    throw error;
  }
}

module.exports = {
  initializeGiftCardsSchema,
  generateGiftCardCode,
  createGiftCard,
  getGiftCardByCode,
  redeemGiftCard,
  getPurchasedGiftCards,
  getReceivedGiftCards,
  checkGiftCardBalance
};
