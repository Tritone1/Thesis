const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { authMiddleware } = require('../middleware/auth');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { runShopping } = require('../services/groundedShoppingService');
const { randomUUID } = require('node:crypto');
const rateLimit = require('express-rate-limit');
const shoppingLimit = rateLimit({ windowMs: 60000, max: 5, keyGenerator: req => String(req.user.userId), message: {success:false,message:'Too many shopping requests. Try again in a minute.'} });
const { query: dbQuery } = require('../config/database');
const {
  loadConversation,
  saveConversation,
  deleteConversation,
  getUserConversations
} = require('../services/aiConversationService');

// Initialize Gemini API
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'test_key');
const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-pro' });

// Input validation middleware
const validateMessage = [
  body('message')
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Message must be 1-2000 characters')
    .escape(),
  body('conversationId')
    .optional()
    .isString()
    .isLength({ max: 255 })
    .withMessage('Invalid conversation ID')
];

const validateSizePrediction = [
  body('height')
    .isNumeric()
    .withMessage('Height must be a number')
    .isFloat({ min: 50, max: 300 })
    .withMessage('Height must be between 50-300 cm'),
  body('weight')
    .isNumeric()
    .withMessage('Weight must be a number')
    .isFloat({ min: 20, max: 500 })
    .withMessage('Weight must be between 20-500 kg')
];

const validateBudgetPlanner = [
  body('totalBudget')
    .isNumeric()
    .withMessage('Budget must be a number')
    .isFloat({ min: 1, max: 1000000 })
    .withMessage('Budget must be between $1 and $1,000,000'),
  body('occasion')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Occasion must be 1-200 characters')
    .escape(),
  body('preferences')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Preferences must be under 500 characters')
    .escape()
];

const validateStyleMatch = [
  body('styleDescription')
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('Style description must be 1-500 characters')
    .escape(),
  body('budget')
    .optional()
    .isNumeric()
    .withMessage('Budget must be a number')
    .isFloat({ min: 1, max: 1000000 })
    .withMessage('Budget must be between $1 and $1,000,000')
];

const validateClearHistory = [
  body('conversationId')
    .optional()
    .isString()
    .isLength({ max: 255 })
    .withMessage('Invalid conversation ID')
];

// Validation error handler
function handleValidationErrors(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
    return true;
  }
  return false;
}

// Function to get trending/featured products (fallback when no keywords match)
async function getTrendingProducts() {
  try {
    const result = await dbQuery(
      `SELECT p.id, p.name, p.price, p.slug, pi.image_url
       FROM products p
       LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
       WHERE p.featured = true AND p.in_stock = true
       ORDER BY p.created_at DESC
       LIMIT 5`,
      []
    );

    return result.rows.map(product => ({
      id: product.id,
      name: product.name,
      price: product.price,
      slug: product.slug,
      image: product.image_url,
      link: `/products/${product.slug || product.id}`
    }));
  } catch (error) {
    console.warn('Error fetching trending products:', error.message);
    return [];
  }
}

// Function to search for products based on keywords
async function searchProducts(keywords) {
  if (!keywords || keywords.length === 0) {
    return getTrendingProducts();
  }

  try {
    const products = [];
    for (const keyword of keywords) {
      const result = await dbQuery(
        `SELECT DISTINCT p.id, p.name, p.price, p.slug, pi.image_url
         FROM products p
         LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
         WHERE (p.name ILIKE $1 OR p.category_id IN (
           SELECT id FROM categories WHERE name ILIKE $1
         ) OR p.description ILIKE $1)
         AND p.in_stock = true
         LIMIT 3`,
        [`%${keyword}%`]
      );
      products.push(...result.rows);
    }

    // Remove duplicates and return unique products
    const uniqueProducts = Array.from(
      new Map(products.map(p => [p.id, p])).values()
    );

    // If no products found, return trending products instead
    if (uniqueProducts.length === 0) {
      return getTrendingProducts();
    }

    return uniqueProducts.slice(0, 5).map(product => ({
      id: product.id,
      name: product.name,
      price: product.price,
      slug: product.slug,
      image: product.image_url,
      link: `/products/${product.slug || product.id}`
    }));
  } catch (error) {
    console.warn('Error searching products:', error.message);
    return getTrendingProducts();
  }
}

// Category mapping: map keywords/queries to specific categories
function mapUserQueryToCategory(text) {
  const lowerText = text.toLowerCase();
  
  // Fashion/Clothing category keywords
  const fashionKeywords = ['outfit', 'outfits', 'dress', 'dresses', 'fashion', 'clothing', 'clothes', 'wear', 'apparel',
    'shirt', 'shirts', 'top', 'tops', 'blouse', 'blazer', 'blazers', 'jacket', 'coat', 'overcoat', 'sweater', 'hoodie',
    'pants', 'trousers', 'jeans', 'shorts', 'skirt', 'skirts', 'chinos', 'chino', 't-shirt', 't-shirts', 'tee',
    'shoes', 'boot', 'boots', 'sneaker', 'sneakers', 'heel', 'heels', 'sandal', 'sandals', 'loafer', 'oxford',
    'casual wear', 'formal wear', 'summer clothes', 'winter clothes', 'business attire'];
  
  // Home & Kitchen category keywords
  const homeKitchenKeywords = ['kitchen', 'home', 'cookware', 'bakeware', 'pots', 'pans', 'dishes', 'bowls', 'plates',
    'cups', 'mugs', 'glasses', 'knife', 'knives', 'utensils', 'furniture', 'chair', 'table', 'desk', 'lamp', 'lighting',
    'shelf', 'shelves', 'pillow', 'pillows', 'blanket', 'blankets', 'bedding', 'mattress', 'sofa', 'couch',
    'coffee', 'tea', 'kettle', 'blender', 'mixer', 'maker', 'oven', 'stove', 'dishware', 'dinnerware'];
  
  // Electronics category keywords
  const electronicsKeywords = ['tech', 'technology', 'electronic', 'electronics', 'gadget', 'gadgets', 'device', 'devices',
    'headphones', 'speaker', 'speakers', 'laptop', 'computer', 'tablet', 'ipad', 'camera', 'microphone', 'monitor',
    'keyboard', 'mouse', 'charger', 'cable', 'cables', 'phone', 'smartphone', 'device', 'screen', 'display'];
  
  // Check which category matches
  for (const keyword of fashionKeywords) {
    if (lowerText.includes(keyword)) {
      return 'Fashion';
    }
  }
  
  for (const keyword of homeKitchenKeywords) {
    if (lowerText.includes(keyword)) {
      return 'Home & Kitchen';
    }
  }
  
  for (const keyword of electronicsKeywords) {
    if (lowerText.includes(keyword)) {
      return 'Electronics';
    }
  }
  
  // No specific category detected
  return null;
}

// Search products by category only (no cross-category results)
async function searchProductsByCategory(category, budget = null) {
  try {
    let query = `SELECT DISTINCT p.id, p.name, p.price, p.slug, pi.image_url, c.name as category_name, p.featured, p.created_at
                 FROM products p
                 LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
                 LEFT JOIN categories c ON p.category_id = c.id
                 WHERE (c.name = $1 OR LOWER(c.name) LIKE '%' || LOWER($1) || '%')
                 AND p.in_stock = true`;
    
    const params = [category];
    
    // Add budget filter if specified
    if (budget && budget > 0) {
      query += ` AND p.price <= $2`;
      params.push(budget);
    }
    
    query += ` ORDER BY p.featured DESC, p.created_at DESC LIMIT 5`;
    
    const result = await dbQuery(query, params);
    
    return result.rows.map(product => ({
      id: product.id,
      name: product.name,
      price: product.price,
      slug: product.slug,
      image: product.image_url,
      category: normalizeBudgetCategoryName(product.category_name, [category]),
      link: `/products/${product.slug || product.id}`
    }));
  } catch (error) {
    console.warn(`Error searching ${category} products:`, error.message);
    return [];
  }
}

// Budget planner occasion rules. Keep these strict so recommendations do not
// drift into unrelated categories just because a generic word matched.
function mapBudgetOccasionToCategories(occasion) {
  const text = (occasion || '').toLowerCase().replace(/\s+/g, ' ').trim();

  if (/\b(workout|gym|exercise|fitness|running|sport|sports)\b/.test(text)) {
    return ['Sports & Outdoors', 'Sports'];
  }

  if (/\b(work|office|business|meeting|presentation|study|school)\b/.test(text)) {
    return ['Office Supplies', 'Office', 'Stationery'];
  }

  if (/\b(casual|date|date night|party|wedding|formal|fashion|outfit|clothes|clothing|style|dinner)\b/.test(text)) {
    return ['Fashion', 'Clothing', 'Apparel', 'Jewelry'];
  }

  if (/\b(vacation|holiday|travel|trip)\b/.test(text)) {
    return ['Fashion', 'Sports & Outdoors'];
  }

  return null;
}

function describeBudgetProductScope(categories) {
  if (!categories || categories.length === 0) {
    return 'products';
  }

  if (categories.includes('Office Supplies')) {
    return 'office products';
  }

  if (categories.includes('Sports & Outdoors') && !categories.includes('Fashion')) {
    return 'sports and workout products';
  }

  if (categories.includes('Fashion')) {
    return 'fashion products';
  }

  return `${categories[0].toLowerCase()} products`;
}

function normalizeBudgetCategoryName(categoryName, targetCategories = []) {
  const name = (categoryName || '').toLowerCase();
  const targets = targetCategories.map(category => category.toLowerCase());

  if (targets.some(category => ['fashion', 'clothing', 'apparel', 'jewelry'].includes(category)) &&
      /(fashion|clothing|apparel|jewelry|accessor)/.test(name)) {
    return 'Fashion';
  }

  if (targets.some(category => ['office supplies', 'office', 'stationery'].includes(category)) &&
      /(office|stationery|furniture)/.test(name)) {
    return 'Office Supplies';
  }

  if (targets.some(category => ['sports & outdoors', 'sports'].includes(category)) &&
      /(sport|outdoor|fitness|exercise)/.test(name)) {
    return 'Sports & Outdoors';
  }

  return categoryName;
}

function buildFallbackBudgetPlan(totalBudget, occasion, preferences, productScope) {
  const mainBudget = Math.round(totalBudget * 0.4);
  const supportBudget = Math.round(totalBudget * 0.35);
  const highlightBudget = Math.round(totalBudget * 0.25);

  if (productScope === 'office products') {
    return `**Your Personalized Budget Plan: $${totalBudget}**

**Occasion:** ${occasion.charAt(0).toUpperCase() + occasion.slice(1)}
**Preferences:** ${preferences || 'practical and useful'}

------------------------------------------

**Smart Budget Allocation:**

**Tier 1: Core Office Essentials (40%)** - $${mainBudget}
Items you will use every day:
- Notebooks, planners, or desk organizers
- Writing tools and document supplies
- Practical accessories for daily work

**Tier 2: Productivity Upgrades (35%)** - $${supportBudget}
Products that make work smoother:
- Desk accessories
- Storage or organization items
- Comfort-focused office additions

**Tier 3: Investment Pick (25%)** - $${highlightBudget}
One higher-quality item:
- Premium planner or organizer
- Better desk setup item
- Durable office product that lasts

------------------------------------------

**Shopping Tips:**
- Choose practical products first
- Prioritize items you will use often
- Keep the set coordinated and work-ready
- Avoid unrelated lifestyle items for a work budget`;
  }

  return `**Your Personalized Budget Plan: $${totalBudget}**

**Occasion:** ${occasion.charAt(0).toUpperCase() + occasion.slice(1)}
**Style:** ${preferences || 'comfortable and stylish'}

------------------------------------------

**Smart Budget Allocation:**

**Tier 1: Foundation Pieces (40%)** - $${mainBudget}
Essential items that form your outfit base:
- Premium basic tops
- Quality bottoms
- Versatile base layers

**Tier 2: Style Enhancers (35%)** - $${supportBudget}
Pieces that elevate your look:
- Accessories
- Layering pieces
- Statement items

**Tier 3: Investment Pick (25%)** - $${highlightBudget}
The signature piece:
- Premium blazer or quality jacket
- Designer-inspired statement item
- Classic piece that lasts

------------------------------------------

**Shopping Tips:**
- Mix budget-friendly basics with one premium piece
- Choose neutral colors as a base, then add accents
- Prioritize fit over brand names
- Look for pieces that work together`;
}

async function searchProductsByCategories(categories, budget = null) {
  if (!categories || categories.length === 0) {
    return [];
  }

  try {
    const normalizedCategories = categories.map(category => category.toLowerCase());
    const normalizedSlugs = categories.map(category => category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
    const params = [normalizedCategories, normalizedSlugs];
    let productQuery = `SELECT DISTINCT p.id, p.name, p.price, p.slug, pi.image_url, c.name as category_name, p.featured, p.created_at
                        FROM products p
                        LEFT JOIN product_images pi ON p.id = pi.product_id AND pi.is_primary = true
                        LEFT JOIN categories c ON p.category_id = c.id
                        WHERE (
                          LOWER(c.name) = ANY($1::text[])
                          OR LOWER(c.slug) = ANY($2::text[])
                          OR EXISTS (
                            SELECT 1
                            FROM unnest($1::text[]) AS target(category)
                            WHERE LOWER(c.name) LIKE '%' || target.category || '%'
                          )
                        )
                        AND p.in_stock = true`;

    if (budget && budget > 0) {
      productQuery += ` AND p.price <= $3`;
      params.push(budget);
    }

    productQuery += ` ORDER BY p.featured DESC, p.created_at DESC LIMIT 10`;

    const result = await dbQuery(productQuery, params);

    return result.rows.map(product => ({
      id: product.id,
      name: product.name,
      price: product.price,
      slug: product.slug,
      image: product.image_url,
      category: normalizeBudgetCategoryName(product.category_name, categories),
      link: `/products/${product.slug || product.id}`
    }));
  } catch (error) {
    console.warn(`Error searching budget planner categories:`, error.message);
    return [];
  }
}

// Extract budget from user message
function extractBudget(text) {
  // Look for dollar amounts or budget keywords
  const matches = text.match(/\$?\s*(\d+(?:\.\d{2})?)/g);
  if (matches && matches.length > 0) {
    const lastMatch = matches[matches.length - 1];
    const number = parseFloat(lastMatch.replace('$', '').trim());
    return number;
  }
  return null;
}

// Extract keywords from AI response for product search
function extractKeywords(text) {
  const keywords = [];
  
  // Comprehensive product keywords - ORDERED BY LENGTH (longest first to avoid partial matches)
  const itemPatterns = [
    // Multi-word phrases first (longest)
    'coffee maker', 'espresso machine', 'tea set', 'kitchen scale', 'olive oil',
    'linen shirt', 'button-down', 't-shirt', 'chelsea boots', 'oxford shoes',
    'white sneakers', 'best sellers', 'trending products', 'portable phone stand',
    // Then single words (shorter)
    'trending', 'popular', 'recommendations', 'suggestion', 'outfits', 'outfit',
    'dresses', 'dress', 'fashion', 'clothing',
    'blazers', 'blazer', 'trousers', 'jeans', 'shirt', 'sweater', 'overcoat', 
    'coat', 'shoes', 'shorts', 'chinos', 'chino', 'boots',
    'coffee', 'tea', 'kettle', 'blender', 'mixer', 'pots', 'pans', 'knives',
    'utensils', 'cookware', 'bakeware', 'dishes', 'plates', 'bowls', 'cups',
    'mugs', 'glasses', 'furniture', 'chair', 'table', 'desk', 'lamp', 'shelf',
    'pillow', 'blanket', 'bedding', 'mattress', 'sofa', 'couch',
    'headphones', 'speakers', 'laptop', 'tablet', 'camera', 'microphone',
    'monitor', 'keyboard', 'mouse', 'charger', 'phone'  // Put 'phone' AFTER 'headphones'
  ];

  const lowerText = text.toLowerCase();
  
  // Check for specific item patterns (now in order, longest first)
  for (const item of itemPatterns) {
    if (lowerText.includes(item)) {
      keywords.push(item);
    }
  }

  // Remove keywords that are substrings of other keywords
  // This prevents "headphones" match from also including "phone"
  const filtered = keywords.filter(keyword => {
    return !keywords.some(other => 
      other !== keyword && other.includes(keyword)
    );
  });

  // Remove duplicates
  const uniqueKeywords = [...new Set(filtered)];

  // If no specific keywords found, try to extract single words that could be products
  if (uniqueKeywords.length === 0) {
    // Check if this is a vague request (should show trending)
    const vagueKeywords = ['find', 'have', 'show', 'give', 'looking', 'want', 'need', 'help'];
    const isVagueRequest = vagueKeywords.some(keyword => lowerText.includes(keyword));
    
    if (isVagueRequest) {
      // Return empty array so getTrendingProducts is called
      return [];
    }
    
    // Extract 4+ character words as potential product keywords
    const words = lowerText.match(/\b[a-z]{4,}\b/g) || [];
    uniqueKeywords.push(...words.slice(0, 3));
  }

  return uniqueKeywords.length > 0 ? uniqueKeywords.slice(0, 5) : [];
}

// Context-aware mock response function - General purpose shopping assistant
function getMockResponse(message, productsFound = [], detectedCategory = null) {
  const msg = message.toLowerCase();
  
  // Build product suggestion with category context
  let productSuggestion = '';
  if (productsFound.length > 0) {
    const categoryLabel = detectedCategory ? ` in ${detectedCategory}` : '';
    productSuggestion = `\n\n📍 I found these${categoryLabel} for you: ${productsFound.map(p => p.name).join(', ')}`;
  } else if (detectedCategory) {
    productSuggestion = `\n\n📍 I didn't find any items in ${detectedCategory} matching your criteria, but I'm showing you our best options.`;
  }
  
  // Greeting
  if (msg.includes('hello') || msg.includes('hi') || msg.includes('hey'))
    return "Hey! 👋 I'm your personal shopping assistant. I can help you find products, compare options, suggest items based on your needs, or answer any questions about our inventory. What are you looking for today?";
  
  // Budget-related
  if (msg.includes('budget') || msg.includes('cheap') || msg.includes('afford') || msg.includes('price') || msg.includes('$'))
    return "Great! I can help you find amazing products within your budget. We have options across all price ranges. Tell me: What are you looking for and what's your budget? I'll find the perfect match!" + productSuggestion;
  
  // Gift/recommendation
  if (msg.includes('gift') || msg.includes('recommend') || msg.includes('suggest'))
    return "Perfect! I'd love to help you find the right gift or product. To give you the best recommendation, tell me: Who is it for? What's the occasion? And what's your budget? I'll find something great!" + productSuggestion;
  
  // Quality/features
  if (msg.includes('quality') || msg.includes('feature') || msg.includes('best') || msg.includes('compare'))
    return "I can definitely help! We carry premium products with excellent quality. Let me know what specific features or uses you're interested in, and I'll recommend the best options we have." + productSuggestion;
  
  // Casual/outfit
  if (msg.includes('casual') || msg.includes('outfit') || msg.includes('wear') || msg.includes('clothes'))
    return (detectedCategory ? `Great choice! Here are some perfect ${detectedCategory.toLowerCase()} options for you!` : "Great choice! I'd love to help you put together the perfect outfit or find casual wear.") + productSuggestion;
  
  // Delivery/shipping
  if (msg.includes('delivery') || msg.includes('shipping') || msg.includes('fast') || msg.includes('how long'))
    return "We offer fast and reliable shipping! For specific delivery details and timeframes, please check your order or contact our support team. Is there a specific product you're interested in?";
  
  // Product search
  if (msg.includes('looking for') || msg.includes('want') || msg.includes('need') || msg.includes('show me'))
    return (detectedCategory ? `Excellent! I found some great ${detectedCategory.toLowerCase()} options for you:` : "Excellent! I found some great options for you:") + productSuggestion + "\n\nLet me know if you'd like to see more or have any questions!";
  
  // Default response with category awareness
  const categoryContext = detectedCategory ? ` for ${detectedCategory}` : '';
  return `For "${message}", I can help you find great products${categoryContext} in our store!` + productSuggestion + (productSuggestion.length > 0 ? "\n\nWould you like more options or details about these products?" : " Tell me more about what you're looking for!");
}

/**
 * POST /api/ai-chat/message
 * Send a message to Gemini AI assistant (or mock if API fails)
 */
router.post('/message', authMiddleware, (req,res,next) => process.env.AI_GROUNDED_SHOPPING_ENABLED === 'true' ? shoppingLimit(req,res,next) : next(), validateMessage, async (req, res) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { message, conversationId } = req.body;
    const userId = req.user.userId;
    const convId = conversationId || `conv_${randomUUID()}`;

    // Load existing conversation history from database
    let conversationHistory = await loadConversation(userId, convId);

    if (process.env.AI_GROUNDED_SHOPPING_ENABLED === 'true') {
      if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) return res.status(503).json({success:false,message:'Shopping assistant is not configured.'});
      try {
        const result = await runShopping({message,history:conversationHistory,genAI,modelName:process.env.GEMINI_MODEL,embeddingName:process.env.GEMINI_EMBEDDING_MODEL});
        conversationHistory.push({role:'user',parts:[{text:message}]},{role:'assistant',parts:[{text:result.message}],products:result.products});
        await saveConversation(userId,convId,conversationHistory);
        return res.json({success:true,...result,conversationId:convId});
      } catch {
        return res.status(503).json({success:false,message:'Shopping assistant is temporarily unavailable.'});
      }
    }

    // Add user message to history
    conversationHistory.push({
      role: 'user',
      parts: [{ text: message }]
    });

    // Detect category from user query and extract budget BEFORE generating response
    const detectedCategory = mapUserQueryToCategory(message);
    const budgetAmount = extractBudget(message);
    
    let recommendedProducts = [];
    
    console.log('🤖 AI Chat - Category Detection:');
    console.log('   User message:', message);
    console.log('   Detected category:', detectedCategory || 'None (will show trending)');
    console.log('   Detected budget:', budgetAmount ? `$${budgetAmount}` : 'None');
    
    // If category detected, search ONLY in that category (never mix categories)
    if (detectedCategory) {
      // First try with budget filter
      recommendedProducts = await searchProductsByCategory(detectedCategory, budgetAmount);
      console.log(`   ✓ Found ${recommendedProducts.length} products in ${detectedCategory} within budget`);
      
      // If no products found with budget filter, show all products in that category
      if (recommendedProducts.length === 0 && budgetAmount) {
        console.log(`   ⚠ No ${detectedCategory} products within budget, showing all ${detectedCategory} products`);
        recommendedProducts = await searchProductsByCategory(detectedCategory, null);
        console.log(`   ✓ Found ${recommendedProducts.length} total ${detectedCategory} products`);
      }
      
      if (recommendedProducts.length > 0) {
        console.log('   Products:', recommendedProducts.map(p => p.name).join(', '));
      } else {
        console.log(`   ✗ No products found in ${detectedCategory} category`);
      }
    } else {
      // No category detected, show trending products
      recommendedProducts = await getTrendingProducts();
      console.log('   📊 No category detected, showing trending products');
    }

    let aiResponse;

    // Try to use Gemini, fallback to mock if API key is invalid
    try {
      if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'your_gemini_api_key_here') {
        throw new Error('API key not configured');
      }

      // System prompt for shopping assistant
      const systemPrompt = `You are a helpful personal shopping assistant for a comprehensive e-commerce store. You help customers find ANY products they need - fashion, home & kitchen, electronics, and more. Your role is to:
- Help customers find perfect items based on their needs and budget
- Provide honest product recommendations
- Answer questions about products and shopping
- Suggest items by category or use case
- Help with budget planning and smart purchases

Be friendly, conversational, and always try to mention specific product types or categories that could help the user. Keep responses concise but informative.`;

      // Prepare conversation history for Gemini
      const history = conversationHistory.map(msg => ({
        role: msg.role === 'user' ? 'user' : 'model',
        parts: msg.parts
      }));

      // Call Gemini API
      const chat = model.startChat({
        history: history.slice(0, -1), // Exclude current message from history
        generationConfig: {
          maxOutputTokens: 500,
        },
      });

      const result = await chat.sendMessage(message);
      aiResponse = result.response.text();
    } catch (error) {
      console.warn('Gemini API failed, using smart mock response:', error.message);
      
      // Detect category for mock response
      const detectedCategoryForMock = mapUserQueryToCategory(message);
      
      // In mock mode, search by category if detected
      let productsFound = [];
      if (detectedCategoryForMock) {
        const budgetAmount = extractBudget(message);
        productsFound = await searchProductsByCategory(detectedCategoryForMock, budgetAmount);
      } else {
        productsFound = await getTrendingProducts();
      }
      
      // Generate better mock response with category context
      aiResponse = getMockResponse(message, productsFound, detectedCategoryForMock);
    }

    console.log('   AI response preview:', aiResponse.substring(0, 100) + '...');

    // Add AI response to history WITH products included
    const assistantMessage = {
      role: 'assistant',
      parts: [{ text: aiResponse }],
      products: recommendedProducts  // Include products in the message
    };
    conversationHistory.push(assistantMessage);

    // Save conversation to database WITH products in messages
    await saveConversation(userId, convId, conversationHistory);

    res.json({
      success: true,
      message: aiResponse,
      products: recommendedProducts,
      conversationId: convId,
    });
  } catch (error) {
    console.error('Error in AI chat:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing message',
      error: error.message,
    });
  }
});

/**
 * POST /api/ai-chat/size-prediction
 */
router.post('/size-prediction', authMiddleware, validateSizePrediction, async (req, res) => {
  try {
    if (handleValidationErrors(req, res)) return;
    const { height, weight, measurements } = req.body;

    const prompt = `Based on these measurements - Height: ${height}cm, Weight: ${weight}kg - what size would you recommend for clothing? Provide a helpful recommendation with reasoning.`;

    try {
      const result = await model.generateContent(prompt);
      const recommendation = result.response.text();

      res.json({
        success: true,
        recommendation: recommendation,
      });
    } catch (geminiError) {
      console.warn('Gemini API failed in size-prediction:', geminiError.message);
      
      // Generate size recommendation based on height/weight
      let sizeRecommendation = 'Medium';
      let explanation = '';
      
      if (height < 160) {
        sizeRecommendation = 'Small';
        explanation = 'Based on your height, we recommend Small sizes for better fit.';
      } else if (height < 175) {
        sizeRecommendation = 'Medium';
        explanation = 'Based on your height, we recommend Medium sizes for comfortable fit.';
      } else if (height < 190) {
        sizeRecommendation = 'Large';
        explanation = 'Based on your height, we recommend Large sizes for proper fit.';
      } else {
        sizeRecommendation = 'XL/XXL';
        explanation = 'Based on your height, we recommend Extra Large sizes for proper fit.';
      }
      
      const fallbackRecommendation = `**Size Recommendation**

Based on your measurements (Height: ${height}cm, Weight: ${weight}kg):

**Recommended Size: ${sizeRecommendation}**

${explanation}

**Tips for Perfect Fit:**
- Always check the size guide for each brand
- Consider your preferred fit (slim, regular, relaxed)
- Length is often more important than width
- Try items when possible to ensure comfort`;

      res.json({
        success: true,
        recommendation: fallbackRecommendation,
      });
    }
  } catch (error) {
    console.error('Size prediction error:', error);
    res.status(500).json({
      success: false,
      message: 'Error predicting size',
      error: error.message,
    });
  }
});

/**
 * POST /api/ai-chat/budget-planner
 */
router.post('/budget-planner', authMiddleware, validateBudgetPlanner, async (req, res) => {
  try {
    if (handleValidationErrors(req, res)) return;
    const { totalBudget, occasion, preferences } = req.body;
    const budgetCategories = mapBudgetOccasionToCategories(occasion);
    const productScope = describeBudgetProductScope(budgetCategories);

    const prompt = `I have a budget of $${totalBudget} to buy ${productScope} for ${occasion}. I prefer items that are ${preferences || 'practical and useful'}. Please create a detailed budget breakdown and product suggestions. Only suggest ${productScope} that match this occasion.`;

    let budgetPlan = '';
    try {
      const result = await model.generateContent(prompt);
      budgetPlan = result.response.text();
    } catch (geminiError) {
      console.warn('Gemini API failed in budget-planner:', geminiError.message);
      
      // Fallback response - more fancy
      budgetPlan = `✨ **Your Personalized Budget Plan: $${totalBudget}** ✨

📋 **Occasion:** ${occasion.charAt(0).toUpperCase() + occasion.slice(1)}
🎨 **Style:** ${preferences}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📊 **Smart Budget Allocation:**

🔹 **Tier 1: Foundation Pieces (40%)** - $${Math.round(totalBudget * 0.4)}
   Essential items that form your outfit base:
   • Premium basic tops (t-shirts, shirts)
   • Quality bottoms (jeans, trousers, skirts)
   • Versatile base layers

🔹 **Tier 2: Style Enhancers (35%)** - $${Math.round(totalBudget * 0.35)}
   Pieces that elevate your look:
   • Trendy accessories (belts, scarves, jewelry)
   • Layering pieces (cardigans, light jackets)
   • Statement items

🔹 **Tier 3: Investment Pick (25%)** - $${Math.round(totalBudget * 0.25)}
   The signature piece:
   • Premium blazer or quality jacket
   • Designer-inspired statement item
   • Classic piece that lasts

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💡 **Pro Shopping Tips:**
✓ Mix budget-friendly basics with one premium piece
✓ Choose neutral colors as a base, add pops of color with accessories
✓ Prioritize fit over brand names
✓ Look for versatile pieces that work together
✓ Check out sale sections for premium items`;
    }

    if (!budgetPlan || budgetPlan.includes('â')) {
      budgetPlan = buildFallbackBudgetPlan(totalBudget, occasion, preferences, productScope);
    }

    let recommendedProducts = [];
    if (budgetCategories) {
      recommendedProducts = await searchProductsByCategories(budgetCategories, totalBudget);
      if (recommendedProducts.length === 0) {
        recommendedProducts = await searchProductsByCategories(budgetCategories, null);
      }
    } else {
      const detectedCategory = mapUserQueryToCategory(`${occasion} ${preferences || ''}`);
      if (detectedCategory) {
        recommendedProducts = await searchProductsByCategory(detectedCategory, totalBudget);
        if (recommendedProducts.length === 0) {
          recommendedProducts = await searchProductsByCategory(detectedCategory, null);
        }
      } else {
        recommendedProducts = await searchProducts([occasion.toLowerCase()]);
      }
    }
    
    // Filter products by budget (sum should not exceed budget)
    let selectedProducts = [];
    let totalCost = 0;
    
    for (const product of recommendedProducts) {
      const price = parseFloat(product.price);
      if (totalCost + price <= totalBudget && selectedProducts.length < 5) {
        selectedProducts.push(product);
        totalCost += price;
      }
    }

    // If the total bundle cannot fit the budget, still show relevant category products.
    if (selectedProducts.length === 0) {
      selectedProducts = recommendedProducts.slice(0, 5);
    }

    console.log('💰 Budget Plan - Recommended products:', selectedProducts.length);

    res.json({
      success: true,
      budgetPlan: budgetPlan,
      recommendedProducts: selectedProducts,
      recommendedCategories: budgetCategories || [],
      occasion: occasion,
      preferences: preferences,
      budget: totalBudget
    });
  } catch (error) {
    console.error('Budget planner error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating budget plan',
      error: error.message,
    });
  }
});

/**
 * POST /api/ai-chat/style-match
 */
router.post('/style-match', authMiddleware, validateStyleMatch, async (req, res) => {
  try {
    if (handleValidationErrors(req, res)) return;
    const { styleDescription, budget } = req.body;

    const prompt = `A customer wants to shop with a ${budget} dollar budget and has the following style: "${styleDescription}". Please suggest specific clothing items and combinations that would match their style and budget.`;

    try {
      const result = await model.generateContent(prompt);
      const styleRecommendations = result.response.text();

      res.json({
        success: true,
        styleRecommendations: styleRecommendations,
      });
    } catch (geminiError) {
      console.warn('Gemini API failed in style-match:', geminiError.message);
      
      // Fallback response
      const fallbackRecommendations = `**Style Recommendations for ${styleDescription} (Budget: $${budget})**

Based on your preferences, here are our suggestions:

**Essential Pieces:**
- Basic t-shirts and long sleeves
- Well-fitting jeans or trousers
- Neutral colored basics (black, white, gray)

**Style Accents:**
- Layering pieces (cardigans, jackets)
- Accessories (belts, scarves, jewelry)
- Shoes (versatile and comfortable options)

**Shopping Strategy ($${budget} Budget):**
1. Invest in 2-3 quality basics (40% of budget)
2. Add layering pieces for versatility (30% of budget)
3. Accessorize and complete the look (30% of budget)

**Tips:**
- Look for timeless pieces that match your style
- Mix and match different pieces for multiple outfits
- Choose colors that work together
- Prioritize comfort and fit`;

      res.json({
        success: true,
        styleRecommendations: fallbackRecommendations,
      });
    }
  } catch (error) {
    console.error('Style match error:', error);
    res.status(500).json({
      success: false,
      message: 'Error matching style',
      error: error.message,
    });
  }
});

/**
 * POST /api/ai-chat/trend-analysis
 */
router.post('/trend-analysis', authMiddleware, async (req, res) => {
  try {
    const prompt = `What are the current fashion trends for this season? Provide an analysis of top trending items, why they're trending, and how customers can style them.`;

    try {
      const result = await model.generateContent(prompt);
      const trendAnalysis = result.response.text();

      res.json({
        success: true,
        trendAnalysis: trendAnalysis,
      });
    } catch (geminiError) {
      console.warn('Gemini API failed in trend-analysis:', geminiError.message);
      
      // Fallback response
      const fallbackTrends = `**Current Fashion Trends**

**1. Oversized & Relaxed Fit** 
- Comfortable, loose-fitting clothing is dominating
- Great for both casual and semi-formal occasions
- Mix oversized pieces with fitted basics

**2. Neutral & Earthy Tones**
- Beige, khaki, olive, and cream colors
- Easier to mix and match
- Timeless and versatile

**3. Sustainable Fashion**
- Eco-friendly materials gaining popularity
- Quality over quantity mindset
- Invest in durable pieces

**4. Vintage & Retro**
- 90s and 80s inspired pieces
- Thrifting becoming more mainstream
- Nostalgia-driven fashion

**5. Tech-Integrated Clothing**
- Functional and practical designs
- Features like hidden pockets
- Performance fabrics

**How to Style These Trends:**
- Mix vintage with modern pieces
- Layer oversized items with fitted basics
- Stick to a neutral color palette
- Choose quality materials that last`;

      res.json({
        success: true,
        trendAnalysis: fallbackTrends,
      });
    }
  } catch (error) {
    console.error('Trend analysis error:', error);
    res.status(500).json({
      success: false,
      message: 'Error analyzing trends',
      error: error.message,
    });
  }
});

/**
 * GET /api/ai-chat/conversations
 * Get all conversations for current user
 */
router.get('/conversations', authMiddleware, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = Math.min(parseInt(req.query.limit) || 20, 50);
    const result = await getUserConversations(req.user.userId, page, limit);
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching conversations',
      error: error.message,
    });
  }
});

/**
 * GET /api/ai-chat/conversations
 * Get user's conversation history
 */
router.get('/conversations', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { page = 1, limit = 20 } = req.query;

    console.log(`📋 Fetching conversations for user ${userId}`);

    const result = await getUserConversations(userId, parseInt(page), parseInt(limit));

    res.json({
      success: true,
      conversations: result.conversations,
      pagination: {
        page: result.page,
        total: result.total,
        totalPages: result.totalPages
      }
    });
  } catch (error) {
    console.error('Error fetching conversations:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching conversation history',
      error: error.message
    });
  }
});

/**
 * GET /api/ai-chat/conversation/:conversationId
 * Load a specific conversation
 */
router.get('/conversation/:conversationId', authMiddleware, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user.userId;

    console.log(`📂 Loading conversation ${conversationId}`);

    const messages = await loadConversation(userId, conversationId);

    res.json({
      success: true,
      conversationId,
      messages: messages.map(msg => ({
        id: msg.id || `msg_${Date.now()}_${Math.random()}`,
        type: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.parts ? msg.parts[0]?.text : msg.text,
        products: msg.products || [],
        timestamp: msg.created_at || new Date()
      }))
    });
  } catch (error) {
    console.error('Error loading conversation:', error);
    res.status(500).json({
      success: false,
      message: 'Error loading conversation',
      error: error.message
    });
  }
});

/**
 * POST /api/ai-chat/clear-history
 * Delete a conversation from the database
 */
router.post('/clear-history', authMiddleware, validateClearHistory, async (req, res) => {
  try {
    if (handleValidationErrors(req, res)) return;
    const { conversationId } = req.body;
    
    if (conversationId) {
      await deleteConversation(req.user.userId, conversationId);
    }

    res.json({
      success: true,
      message: 'Conversation history cleared',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error clearing history',
      error: error.message,
    });
  }
});

module.exports = router;
