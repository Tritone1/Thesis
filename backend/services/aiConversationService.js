/**
 * AI Conversation Persistence Service
 * Stores conversations in PostgreSQL instead of in-memory
 * 
 * Features:
 * - User-isolated conversations
 * - Automatic cleanup of old conversations
 * - Pagination for history
 * - JSON storage for flexibility
 */

const { query } = require('../config/database');

/**
 * Initialize the ai_conversations table
 */
async function initializeAIConversationSchema() {
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS ai_conversations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        conversation_id VARCHAR(255) NOT NULL,
        title VARCHAR(255) DEFAULT 'New Conversation',
        messages JSONB DEFAULT '[]'::jsonb,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, conversation_id)
      );
    `);

    await query(`
      CREATE INDEX IF NOT EXISTS idx_ai_conversations_user_id 
      ON ai_conversations(user_id);
    `);

    await query(`
      CREATE INDEX IF NOT EXISTS idx_ai_conversations_updated_at 
      ON ai_conversations(updated_at DESC);
    `);

    console.log('✅ AI conversations schema initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize AI conversations schema:', error.message);
    throw error;
  }
}

/**
 * Load conversation messages from database
 */
async function loadConversation(userId, conversationId) {
  try {
    const result = await query(
      'SELECT messages FROM ai_conversations WHERE user_id = $1 AND conversation_id = $2',
      [userId, conversationId]
    );
    return result.rows.length > 0 ? result.rows[0].messages : [];
  } catch (error) {
    console.error('Error loading conversation:', error.message);
    return [];
  }
}

/**
 * Save conversation messages to database (upsert)
 */
async function saveConversation(userId, conversationId, messages, title) {
  try {
    const titleValue = title || (messages.length > 0 ? messages[0]?.parts?.[0]?.text?.substring(0, 100) : 'New Conversation');

    await query(
      `INSERT INTO ai_conversations (user_id, conversation_id, messages, title, updated_at)
       VALUES ($1, $2, $3::jsonb, $4, NOW())
       ON CONFLICT (user_id, conversation_id) 
       DO UPDATE SET messages = $3::jsonb, title = COALESCE($4, ai_conversations.title), updated_at = NOW()`,
      [userId, conversationId, JSON.stringify(messages), titleValue]
    );
  } catch (error) {
    console.error('Error saving conversation:', error.message);
  }
}

/**
 * Delete a specific conversation
 */
async function deleteConversation(userId, conversationId) {
  try {
    await query(
      'DELETE FROM ai_conversations WHERE user_id = $1 AND conversation_id = $2',
      [userId, conversationId]
    );
    return true;
  } catch (error) {
    console.error('Error deleting conversation:', error.message);
    return false;
  }
}

/**
 * Get all conversations for a user (paginated)
 */
async function getUserConversations(userId, page = 1, limit = 20) {
  try {
    const offset = (page - 1) * limit;

    const countResult = await query(
      'SELECT COUNT(*) as total FROM ai_conversations WHERE user_id = $1',
      [userId]
    );

    const result = await query(
      `SELECT id, conversation_id, title, 
              jsonb_array_length(messages) as message_count,
              created_at, updated_at
       FROM ai_conversations 
       WHERE user_id = $1
       ORDER BY updated_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    return {
      conversations: result.rows,
      total: parseInt(countResult.rows[0].total),
      page,
      totalPages: Math.ceil(parseInt(countResult.rows[0].total) / limit)
    };
  } catch (error) {
    console.error('Error getting user conversations:', error.message);
    return { conversations: [], total: 0, page: 1, totalPages: 0 };
  }
}

/**
 * Clean up old conversations (older than 30 days)
 */
async function cleanupOldConversations() {
  try {
    const result = await query(
      `DELETE FROM ai_conversations WHERE updated_at < NOW() - INTERVAL '30 days'`
    );
    if (result.rowCount > 0) {
      console.log(`🧹 Cleaned up ${result.rowCount} old AI conversations`);
    }
  } catch (error) {
    console.error('Error cleaning up conversations:', error.message);
  }
}

module.exports = {
  initializeAIConversationSchema,
  loadConversation,
  saveConversation,
  deleteConversation,
  getUserConversations,
  cleanupOldConversations
};
