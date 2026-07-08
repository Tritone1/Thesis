'use client';

import { useState, useRef, useEffect } from 'react';

/**
 * Advanced AI Shopping Assistant Chat Component
 * Features:
 * - Multi-turn conversations
 * - Product recommendations
 * - Size/fit prediction
 * - Budget planning
 * - Occasion-based guidance
 * - Smooth animations
 */

// Helper function to get auth token
function getAuthToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('auth_token');
}

// Helper function to format timestamp
function formatTime(timestamp) {
  if (!timestamp) return '';
  
  // Convert string to Date if needed
  const date = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;
  
  if (!(date instanceof Date) || isNaN(date)) {
    return '';
  }
  
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// Helper function to ensure message timestamps are Date objects
function normalizeMessages(messages) {
  return messages.map(msg => ({
    ...msg,
    timestamp: typeof msg.timestamp === 'string' ? new Date(msg.timestamp) : msg.timestamp
  }));
}

export default function AdvancedAIChat() {
  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'assistant',
      content:
        'Hey! 👋 I\'m your personal shopping assistant. How can I help you find the perfect items today? You can ask me about specific products, styles, outfits for occasions, or budgets!',
      timestamp: null,
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const messagesEndRef = useRef(null);
  const [selectedTab, setSelectedTab] = useState('chat');
  const [conversations, setConversations] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(false);

  // Set initial message timestamp client-side to avoid SSR hydration mismatch
  useEffect(() => {
    setMessages(prev =>
      prev.map(msg => (msg.timestamp === null ? { ...msg, timestamp: new Date() } : msg))
    );
  }, []);

  // Load conversation history on mount
  useEffect(() => {
    loadConversationHistory();
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  /**
   * Load user's conversation history from database
   */
  const loadConversationHistory = async () => {
    try {
      const token = getAuthToken();
      if (!token) return;

      setLoadingConversations(true);
      const response = await fetch('/api/ai-chat/conversations?limit=10', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();
      if (data.success) {
        console.log('📋 Loaded conversations:', data.conversations.length);
        setConversations(data.conversations || []);
      }
    } catch (err) {
      console.error('Error loading conversation history:', err);
    } finally {
      setLoadingConversations(false);
    }
  };

  /**
   * Load a specific conversation
   */
  const loadConversation = async (conversationIdToLoad) => {
    try {
      const token = getAuthToken();
      if (!token) return;

      console.log('📂 Loading conversation:', conversationIdToLoad);
      const response = await fetch(`/api/ai-chat/conversation/${conversationIdToLoad}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();
      if (data.success) {
        console.log('✅ Loaded', data.messages.length, 'messages');
        // Normalize timestamps to ensure they're Date objects
        const normalizedMessages = normalizeMessages(data.messages);
        setMessages(normalizedMessages);
        setConversationId(conversationIdToLoad);
        setSelectedTab('chat');
      }
    } catch (err) {
      console.error('Error loading conversation:', err);
    }
  };

  /**
   * Start a new conversation
   */
  const startNewConversation = () => {
    setMessages([
      {
        id: 1,
        type: 'assistant',
        content:
          'Hey! 👋 I\'m your personal shopping assistant. How can I help you find the perfect items today? You can ask me about specific products, styles, outfits for occasions, or budgets!',
        timestamp: new Date(),
      },
    ]);
    setConversationId(null);
    setSelectedTab('chat');
    loadConversationHistory(); // Refresh the list
  };

  /**
   * Delete a conversation
   */
  const deleteConversation = async (conversationIdToDelete) => {
    try {
      const token = getAuthToken();
      if (!token) return;

      const response = await fetch('/api/ai-chat/clear-history', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ conversationId: conversationIdToDelete })
      });

      const data = await response.json();
      if (data.success) {
        console.log('🗑️ Conversation deleted');
        loadConversationHistory(); // Refresh the list
        if (conversationId === conversationIdToDelete) {
          startNewConversation();
        }
      }
    } catch (err) {
      console.error('Error deleting conversation:', err);
    }
  };

  /**
   * Send message to AI assistant
   */
  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!inputValue.trim()) return;

    const userMessageContent = inputValue;

    // Add user message
    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: userMessageContent,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setLoading(true);

    try {
      const token = getAuthToken();
      const response = await fetch('/api/ai-chat/message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: userMessageContent,
          conversationId: conversationId || undefined,
        }),
      });

      const data = await response.json();

      if (data.success) {
        // Update conversation ID if this is a new conversation
        if (!conversationId && data.conversationId) {
          console.log('💬 New conversation created:', data.conversationId);
          setConversationId(data.conversationId);
        }

        const aiMessage = {
          id: Date.now() + 1,
          type: 'assistant',
          content: data.message,
          products: data.products || [],
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, aiMessage]);
      } else {
        const errorMessage = {
          id: Date.now() + 1,
          type: 'assistant',
          content: data.message || 'Error: ' + (response.status === 401 ? 'Please log in first' : 'Could not process your request'),
          timestamp: new Date(),
        };
        setMessages(prev => [...prev, errorMessage]);
        console.error('API Error:', data);
      }
    } catch (error) {
      console.error('Error:', error);
      const errorMessage = {
        id: Date.now() + 1,
        type: 'assistant',
        content: `Error: ${error.message}. Check that backend is running on port 4000.`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Open budget planner modal
   */
  const handleBudgetPlanner = async () => {
    setSelectedTab('budget');
    // Could open a modal or new section for budget planning
  };

  /**
   * Open size predictor
   */
  const handleSizePredictor = () => {
    setSelectedTab('size');
  };

  /**
   * Clear conversation history
   */
  const handleClearHistory = async () => {
    if (confirm('Clear all messages?')) {
      setMessages([
        {
          id: 1,
          type: 'assistant',
          content:
            'Hey! 👋 I\'m your personal shopping assistant. How can I help you find the perfect items today?',
          timestamp: new Date(),
        },
      ]);

      await fetch('/api/ai-chat/clear-history', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(getAuthToken() ? { Authorization: `Bearer ${getAuthToken()}` } : {}),
        },
        body: JSON.stringify({ conversationId }),
      });
    }
  };

  /**
   * Quick action buttons
   */
  const quickActions = [
    { label: '👗 Find an Outfit', action: () => setInputValue('I need a casual outfit for lunch with friends') },
    { label: '💰 Budget Help', action: () => setInputValue('I have $200 to spend, help me plan 3 outfits') },
    { label: '📏 Size Check', action: handleSizePredictor },
    { label: '🔥 What\'s Trending?', action: () => setInputValue('What products are trending right now?') },
  ];

  return (
    <div className="w-full h-screen flex flex-col bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 shadow-sm">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">🤖 Smart Shopping Assistant</h2>
            <p className="text-sm text-gray-500">Your personal AI stylist & shopping guide</p>
          </div>
          <button
            onClick={handleClearHistory}
            className="text-gray-500 hover:text-gray-700 transition-colors"
            title="Clear conversation"
          >
            ↻
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200 px-6 flex gap-4">
        {['chat', 'budget', 'size'].map(tab => (
          <button
            key={tab}
            onClick={() => setSelectedTab(tab)}
            className={`px-4 py-3 font-medium transition-colors border-b-2 ${
              selectedTab === tab
                ? 'text-indigo-600 border-indigo-600'
                : 'text-gray-600 border-transparent hover:text-gray-900'
            }`}
          >
            {tab === 'chat' && '💬 Chat'}
            {tab === 'budget' && '💰 Budget Planner'}
            {tab === 'size' && '📏 Size Helper'}
          </button>
        ))}
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden flex">
        {/* Conversations Sidebar */}
        <div className="w-64 bg-gray-50 border-r border-gray-200 flex flex-col">
          <div className="p-4 border-b border-gray-200">
            <button
              onClick={startNewConversation}
              className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
            >
              + New Chat
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            <div className="p-2 space-y-2">
              {loadingConversations ? (
                <div className="text-center text-gray-500 text-sm py-4">Loading...</div>
              ) : conversations.length === 0 ? (
                <div className="text-center text-gray-500 text-xs py-4">No conversations yet</div>
              ) : (
                conversations.map(conv => (
                  <div
                    key={conv.conversation_id}
                    className={`p-3 rounded-lg cursor-pointer transition-all group ${
                      conversationId === conv.conversation_id
                        ? 'bg-indigo-100 border border-indigo-300'
                        : 'bg-white border border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => loadConversation(conv.conversation_id)}
                  >
                    <p className="text-sm font-medium text-gray-900 truncate">{conv.title}</p>
                    <p className="text-xs text-gray-500 truncate mt-1">
                      {conv.message_count || 0} messages
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      {new Date(conv.updated_at).toLocaleDateString()}
                    </p>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteConversation(conv.conversation_id);
                      }}
                      className="text-xs text-red-600 hover:text-red-700 mt-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      Delete
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Chat Section */}
        {selectedTab === 'chat' && (
          <div className="flex-1 flex flex-col">
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {messages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'} animate-fadeIn`}
                >
                  <div
                    className={`max-w-md lg:max-w-2xl rounded-lg p-4 ${
                      msg.type === 'user'
                        ? 'bg-indigo-600 text-white rounded-br-none'
                        : 'bg-white text-gray-900 border border-gray-200 rounded-bl-none shadow-sm'
                    }`}
                  >
                    <p className="text-sm">{msg.content}</p>

                    {/* Product recommendations */}
                    {msg.products && msg.products.length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-opacity-20 border-gray-300 pt-2">
                        {msg.products.map((product, idx) => (
                          <a
                            key={idx}
                            href={`/products/${product.id}`}
                            className="block p-2 bg-gray-50 hover:bg-gray-100 rounded text-indigo-600 hover:text-indigo-700 transition-colors text-xs"
                          >
                            <div className="font-medium">{product.name}</div>
                            <div className="text-gray-600">{product.price}</div>
                          </a>
                        ))}
                      </div>
                    )}

                    <span className="text-xs opacity-75 mt-2 block">
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-gray-200 rounded-lg rounded-bl-none p-4 shadow-sm">
                    <div className="flex gap-2">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce animation-delay-100"></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce animation-delay-200"></div>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Quick Actions */}
            {messages.length <= 1 && (
              <div className="px-6 py-4 bg-white border-t border-gray-200">
                <p className="text-sm text-gray-600 font-medium mb-3">Quick Start:</p>
                <div className="grid grid-cols-2 gap-2">
                  {quickActions.map((action, idx) => (
                    <button
                      key={idx}
                      onClick={action.action}
                      className="text-left text-sm bg-indigo-50 hover:bg-indigo-100 text-indigo-700 p-3 rounded-lg transition-colors border border-indigo-200 hover:border-indigo-300"
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Input */}
            <form onSubmit={handleSendMessage} className="border-t border-gray-200 bg-white p-4">
              <div className="flex gap-3">
                <input
                  type="text"
                  value={inputValue}
                  onChange={e => setInputValue(e.target.value)}
                  placeholder="Ask me anything... (e.g., 'Find me summer dresses under $50')"
                  className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  disabled={loading}
                />
                <button
                  type="submit"
                  disabled={loading || !inputValue.trim()}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 text-white px-6 py-3 rounded-lg font-medium transition-colors"
                >
                  {loading ? '...' : '→'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Budget Planner */}
        {selectedTab === 'budget' && (
          <BudgetPlannerTab />
        )}

        {/* Size Helper */}
        {selectedTab === 'size' && (
          <SizeHelperTab />
        )}
      </div>

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .animate-fadeIn {
          animation: fadeIn 0.3s ease-in-out;
        }

        .animation-delay-100 {
          animation-delay: 100ms;
        }

        .animation-delay-200 {
          animation-delay: 200ms;
        }
      `}</style>
    </div>
  );
}

/**
 * Budget Planner Tab Component
 */
function BudgetPlannerTab() {
  const [budget, setBudget] = useState(200);
  const [occasion, setOccasion] = useState('casual');
  const [preferences, setPreferences] = useState('comfortable and stylish');
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState(null);
  const [products, setProducts] = useState([]);

  const handleCreatePlan = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      const response = await fetch('/api/ai-chat/budget-planner', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          totalBudget: budget,
          occasion,
          preferences,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setPlan(data.budgetPlan || '');
        setProducts(Array.isArray(data.recommendedProducts) ? data.recommendedProducts : []);
      } else {
        setPlan(data.message || 'Unable to create budget plan');
        setProducts([]);
      }
    } catch (error) {
      console.error('Error:', error);
      setPlan('Error creating budget plan: ' + error.message);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <h3 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">
          💎 Smart Budget Planner
        </h3>

        <div className="bg-white rounded-lg p-8 space-y-6 shadow-md border border-indigo-100">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              💰 Total Budget: <span className="text-2xl text-indigo-600">${budget}</span>
            </label>
            <input
              type="range"
              min="50"
              max="1000"
              value={budget}
              onChange={e => setBudget(parseInt(e.target.value))}
              className="w-full h-2 bg-gradient-to-r from-indigo-200 to-purple-200 rounded-lg appearance-none cursor-pointer"
            />
            <div className="text-xs text-gray-500 mt-2 flex justify-between font-medium">
              <span>$50</span>
              <span>$1000</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">🎯 What's the Occasion?</label>
            <select
              value={occasion}
              onChange={e => setOccasion(e.target.value)}
              className="w-full px-4 py-3 border-2 border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
            >
              <option>casual</option>
              <option>work</option>
              <option>workout</option>
              <option>date night</option>
              <option>wedding</option>
              <option>party</option>
              <option>formal</option>
              <option>vacation</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">✨ Your Style Preferences</label>
            <textarea
              value={preferences}
              onChange={e => setPreferences(e.target.value)}
              placeholder="E.g., comfortable, minimalist, colorful, elegant, trendy..."
              className="w-full px-4 py-3 border-2 border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
              rows="3"
            />
          </div>

          <button
            onClick={handleCreatePlan}
            disabled={loading}
            className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 disabled:from-gray-400 disabled:to-gray-400 text-white py-3 rounded-lg font-bold text-lg transition-all transform hover:scale-105 active:scale-95"
          >
            {loading ? '🔄 Creating Your Perfect Plan...' : '✨ Generate Budget Plan'}
          </button>
        </div>

        {plan && (
          <div className="space-y-6">
            {/* Plan Text */}
            <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border-2 border-indigo-200 rounded-lg p-8">
              <div className="text-gray-800 whitespace-pre-wrap text-sm leading-relaxed font-medium">
                {plan}
              </div>
            </div>

            {/* Recommended Products */}
            {products && Array.isArray(products) && products.length > 0 && (
              <div className="bg-white rounded-lg p-8 border-2 border-emerald-200 shadow-md">
                <h4 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-teal-600 mb-6">
                  🛍️ Recommended Products for Your Budget
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {products.map((product, idx) => (
                    <a
                      key={idx}
                      href={`/products/${product.id}`}
                      className="group block p-4 bg-gradient-to-br from-emerald-50 to-teal-50 hover:from-emerald-100 hover:to-teal-100 rounded-lg border-2 border-emerald-200 hover:border-emerald-400 transition-all transform hover:scale-105 hover:shadow-lg"
                    >
                      <div className="font-bold text-gray-900 group-hover:text-emerald-700 transition-colors mb-2 line-clamp-2">
                        {product.name}
                      </div>
                      <div className="text-2xl font-bold text-emerald-600 mb-3">
                        ${parseFloat(product.price).toFixed(2)}
                      </div>
                      <div className="text-sm text-gray-600 group-hover:text-teal-700 font-semibold">
                        View Product →
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Size Helper Tab Component
 */
function SizeHelperTab() {
  const [height, setHeight] = useState(170);
  const [weight, setWeight] = useState(65);
  const [loading, setLoading] = useState(false);
  const [recommendation, setRecommendation] = useState(null);

  const handlePredictSize = async () => {
    setLoading(true);
    try {
      const token = getAuthToken();
      const response = await fetch('/api/ai-chat/size-prediction', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          height,
          weight,
          measurements: `${height}cm, ${weight}kg`,
          previousSize: 'M',
          productCategory: 'clothing',
        }),
      });

      const data = await response.json();
      if (data.success) {
        setRecommendation(data.recommendation);
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <h3 className="text-xl font-bold text-gray-900">Find Your Perfect Size</h3>

        <div className="bg-white rounded-lg p-6 space-y-4 shadow-sm border border-gray-200">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Height: {height}cm
            </label>
            <input
              type="range"
              min="140"
              max="210"
              value={height}
              onChange={e => setHeight(parseInt(e.target.value))}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Weight: {weight}kg
            </label>
            <input
              type="range"
              min="40"
              max="150"
              value={weight}
              onChange={e => setWeight(parseInt(e.target.value))}
              className="w-full"
            />
          </div>

          <button
            onClick={handlePredictSize}
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 text-white py-3 rounded-lg font-medium transition-colors"
          >
            {loading ? 'Analyzing...' : 'Get Size Recommendation'}
          </button>
        </div>

        {recommendation && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-6">
            <h4 className="font-semibold text-gray-900 mb-4">Size Recommendation:</h4>
            <div className="text-gray-700 whitespace-pre-wrap text-sm">{recommendation}</div>
          </div>
        )}
      </div>
    </div>
  );
}
