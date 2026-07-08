'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function GiftCardsDashboard() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [purchasedCards, setPurchasedCards] = useState([]);
  const [receivedCards, setReceivedCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('purchased');
  const [copied, setCopied] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
      return;
    }
    fetchGiftCards();
  }, [isAuthenticated]);

  const fetchGiftCards = async () => {
    try {
      setLoading(true);
      setError('');

      const token = localStorage.getItem('token');
      if (!token) {
        router.push('/login');
        return;
      }

      // Fetch purchased cards
      const purchasedResponse = await fetch('/api/gift-cards/user/purchased', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      // Fetch received cards
      const receivedResponse = await fetch('/api/gift-cards/user/received', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!purchasedResponse.ok || !receivedResponse.ok) {
        throw new Error('Failed to fetch gift cards');
      }

      const purchasedData = await purchasedResponse.json();
      const receivedData = await receivedResponse.json();

      setPurchasedCards(Array.isArray(purchasedData) ? purchasedData : []);
      setReceivedCards(Array.isArray(receivedData) ? receivedData : []);
    } catch (err) {
      setError(err.message);
      console.error('Error fetching gift cards:', err);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (code) => {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleResendEmail = async (code, recipientEmail) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/gift-cards/resend-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ code, email: recipientEmail })
      });

      if (!response.ok) {
        throw new Error('Failed to resend email');
      }

      alert('Email resent successfully!');
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  if (!isAuthenticated) {
    return null;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-amber-600"></div>
          <p className="mt-4 text-gray-600">Loading your gift cards...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 py-12 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-12">
          <div>
            <h1 className="text-4xl font-bold text-gray-800 mb-2">My Gift Cards</h1>
            <p className="text-gray-600">Manage your purchased and received gift cards</p>
          </div>
          <button
            onClick={() => router.push('/gift-cards/purchase')}
            className="bg-amber-600 hover:bg-amber-700 text-white font-semibold py-3 px-6 rounded-lg transition"
          >
            + Purchase Gift Card
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700 font-semibold">{error}</p>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-4 mb-8 border-b border-gray-300">
          <button
            onClick={() => setActiveTab('purchased')}
            className={`pb-4 px-4 font-semibold text-lg transition border-b-2 ${
              activeTab === 'purchased'
                ? 'text-amber-600 border-b-amber-600'
                : 'text-gray-600 border-b-transparent hover:text-amber-600'
            }`}
          >
            Purchased ({purchasedCards.length})
          </button>
          <button
            onClick={() => setActiveTab('received')}
            className={`pb-4 px-4 font-semibold text-lg transition border-b-2 ${
              activeTab === 'received'
                ? 'text-amber-600 border-b-amber-600'
                : 'text-gray-600 border-b-transparent hover:text-amber-600'
            }`}
          >
            Received ({receivedCards.length})
          </button>
        </div>

        {/* Purchased Cards Tab */}
        {activeTab === 'purchased' && (
          <div>
            {purchasedCards.length === 0 ? (
              <div className="bg-white rounded-lg shadow p-12 text-center">
                <h3 className="text-xl font-semibold text-gray-800 mb-2">No purchased gift cards yet</h3>
                <p className="text-gray-600 mb-6">Start by purchasing a gift card for someone special</p>
                <button
                  onClick={() => router.push('/gift-cards/purchase')}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2 px-6 rounded-lg transition"
                >
                  Purchase Now
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {purchasedCards.map((card) => (
                  <div key={card.id} className="bg-white rounded-lg shadow-lg overflow-hidden hover:shadow-xl transition">
                    {/* Card Header */}
                    <div className="bg-gradient-to-r from-amber-600 to-orange-600 text-white p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <p className="text-sm opacity-90 mb-2">To: {card.recipientName}</p>
                          <p className="text-xs opacity-75">{card.recipientEmail}</p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          card.isActive
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {card.isActive ? 'Active' : 'Used'}
                        </span>
                      </div>
                      <div className="pt-4 border-t border-white border-opacity-30">
                        <p className="text-sm opacity-90">Balance</p>
                        <p className="text-2xl font-bold">${card.balance?.toFixed(2) || '0.00'}</p>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-6 space-y-4">
                      {/* Code */}
                      <div>
                        <p className="text-sm text-gray-600 mb-2">Gift Card Code</p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={card.code}
                            readOnly
                            className="flex-1 px-3 py-2 bg-gray-100 border border-gray-300 rounded font-mono text-sm text-center"
                          />
                          <button
                            onClick={() => copyToClipboard(card.code)}
                            className={`px-4 py-2 rounded font-semibold transition ${
                              copied === card.code
                                ? 'bg-green-600 text-white'
                                : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                            }`}
                          >
                            {copied === card.code ? '✓ Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>

                      {/* Amount & Date */}
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">Original Amount</p>
                          <p className="font-semibold text-gray-800">${card.initialBalance?.toFixed(2)}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Purchased</p>
                          <p className="font-semibold text-gray-800">
                            {new Date(card.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      {/* Expiry */}
                      {card.expiresAt && (
                        <div className="p-3 bg-amber-50 border border-amber-200 rounded">
                          <p className="text-xs text-gray-600">Expires</p>
                          <p className="font-semibold text-amber-700">
                            {new Date(card.expiresAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric'
                            })}
                          </p>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleResendEmail(card.code, card.recipientEmail)}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded transition text-sm"
                        >
                          Resend Email
                        </button>
                        <button
                          onClick={() => router.push(`/gift-cards/redeem?code=${card.code}`)}
                          className="flex-1 bg-gray-600 hover:bg-gray-700 text-white font-semibold py-2 rounded transition text-sm"
                        >
                          View Balance
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Received Cards Tab */}
        {activeTab === 'received' && (
          <div>
            {receivedCards.length === 0 ? (
              <div className="bg-white rounded-lg shadow p-12 text-center">
                <h3 className="text-xl font-semibold text-gray-800 mb-2">No received gift cards yet</h3>
                <p className="text-gray-600 mb-6">When someone sends you a gift card, it will appear here</p>
                <button
                  onClick={() => router.push('/products')}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2 px-6 rounded-lg transition"
                >
                  Start Shopping
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {receivedCards.map((card) => (
                  <div key={card.id} className="bg-white rounded-lg shadow-lg overflow-hidden hover:shadow-xl transition">
                    {/* Card Header */}
                    <div className="bg-gradient-to-r from-green-600 to-emerald-600 text-white p-6">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <p className="text-sm opacity-90 mb-2">From: {card.senderName || 'Anonymous'}</p>
                          <p className="text-xs opacity-75">Gift Card</p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          card.isActive
                            ? 'bg-green-200 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}>
                          {card.isActive ? 'Ready' : 'Used'}
                        </span>
                      </div>
                      <div className="pt-4 border-t border-white border-opacity-30">
                        <p className="text-sm opacity-90">Available Balance</p>
                        <p className="text-2xl font-bold">${card.balance?.toFixed(2) || '0.00'}</p>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-6 space-y-4">
                      {/* Message */}
                      {card.message && (
                        <div className="bg-amber-50 border border-amber-200 rounded p-4">
                          <p className="text-sm text-gray-600 mb-2">Message from {card.senderName || 'Sender'}:</p>
                          <p className="text-gray-800 italic">"{card.message}"</p>
                        </div>
                      )}

                      {/* Code */}
                      <div>
                        <p className="text-sm text-gray-600 mb-2">Gift Card Code</p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={card.code}
                            readOnly
                            className="flex-1 px-3 py-2 bg-gray-100 border border-gray-300 rounded font-mono text-sm text-center"
                          />
                          <button
                            onClick={() => copyToClipboard(card.code)}
                            className={`px-4 py-2 rounded font-semibold transition ${
                              copied === card.code
                                ? 'bg-green-600 text-white'
                                : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                            }`}
                          >
                            {copied === card.code ? '✓ Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>

                      {/* Amount & Date */}
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">Original Amount</p>
                          <p className="font-semibold text-gray-800">${card.initialBalance?.toFixed(2)}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Received</p>
                          <p className="font-semibold text-gray-800">
                            {new Date(card.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      {/* Expiry */}
                      {card.expiresAt && (
                        <div className="p-3 bg-amber-50 border border-amber-200 rounded">
                          <p className="text-xs text-gray-600">Expires</p>
                          <p className="font-semibold text-amber-700">
                            {new Date(card.expiresAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric'
                            })}
                          </p>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex gap-2">
                        <button
                          onClick={() => router.push('/gift-cards/redeem')}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white font-semibold py-2 rounded transition text-sm"
                        >
                          Use Gift Card
                        </button>
                        <button
                          onClick={() => router.push('/products')}
                          className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded transition text-sm"
                        >
                          Shop Now
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Empty State for Both Tabs */}
        {purchasedCards.length === 0 && receivedCards.length === 0 && (
          <div className="mt-12 bg-white rounded-lg shadow p-12 text-center">
            <h3 className="text-2xl font-bold text-gray-800 mb-4">No gift cards yet</h3>
            <p className="text-gray-600 mb-8">Get started with our gift cards - perfect for any occasion</p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={() => router.push('/gift-cards/purchase')}
                className="bg-amber-600 hover:bg-amber-700 text-white font-semibold py-3 px-8 rounded-lg transition"
              >
                Purchase a Gift Card
              </button>
              <button
                onClick={() => router.push('/products')}
                className="bg-gray-600 hover:bg-gray-700 text-white font-semibold py-3 px-8 rounded-lg transition"
              >
                Browse Products
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
