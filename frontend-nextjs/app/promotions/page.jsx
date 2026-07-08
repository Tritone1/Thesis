'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function PromotionsPage() {
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPromotions();
  }, []);

  const fetchPromotions = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/promotions/active');
      
      if (!response.ok) {
        throw new Error('Failed to fetch promotions');
      }

      const data = await response.json();
      setPromotions(data.data || []);
    } catch (err) {
      setError(err.message);
      console.error('Error fetching promotions:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-amber-600"></div>
          <p className="mt-4 text-gray-600">Loading promotions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 py-12 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">🎉 Current Promotions</h1>
          <p className="text-gray-600 text-lg">Don't miss our amazing deals and offers</p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-700 font-semibold">{error}</p>
          </div>
        )}

        {/* Promotions Grid */}
        {promotions.length === 0 ? (
          <div className="bg-white rounded-lg shadow-lg p-12 text-center">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">No Active Promotions</h2>
            <p className="text-gray-600 mb-6">Check back soon for amazing deals and special offers!</p>
            <Link
              href="/products"
              className="inline-block bg-amber-600 hover:bg-amber-700 text-white font-semibold py-3 px-8 rounded-lg transition"
            >
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {promotions.map((promo) => (
              <PromotionCard key={promo.id} promotion={promo} />
            ))}
          </div>
        )}

        {/* Info Section */}
        <div className="mt-12 bg-white rounded-lg shadow p-8">
          <h3 className="text-2xl font-bold text-gray-800 mb-4">💡 How to Use Promotions</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <div className="text-3xl font-bold text-amber-600 mb-2">1</div>
              <p className="text-gray-700"><strong>Find a Deal</strong> - Browse our active promotions above</p>
            </div>
            <div>
              <div className="text-3xl font-bold text-amber-600 mb-2">2</div>
              <p className="text-gray-700"><strong>Add to Cart</strong> - Add products that qualify for the promotion</p>
            </div>
            <div>
              <div className="text-3xl font-bold text-amber-600 mb-2">3</div>
              <p className="text-gray-700"><strong>Apply Code</strong> - Enter the promo code at checkout</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PromotionCard({ promotion }) {
  return (
    <div className="bg-white rounded-lg shadow-lg overflow-hidden hover:shadow-xl transition">
      {/* Header */}
      <div className="bg-gradient-to-r from-amber-600 to-orange-600 text-white p-6">
        <h3 className="text-xl font-bold mb-2">{promotion.name}</h3>
        {promotion.code && (
          <div className="flex items-center gap-2">
            <span className="text-sm opacity-90">Code:</span>
            <code className="bg-white bg-opacity-20 px-3 py-1 rounded font-mono font-bold">
              {promotion.code}
            </code>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-6">
        {/* Description */}
        {promotion.description && (
          <p className="text-gray-700 mb-4">{promotion.description}</p>
        )}

        {/* Details */}
        <div className="space-y-3 mb-6">
          {/* Promotion Type */}
          <div className="flex items-start gap-3">
            <span className="text-lg">📦</span>
            <div>
              <p className="text-sm text-gray-600">Promotion Type</p>
              <p className="font-semibold text-gray-800 capitalize">
                {promotion.promotion_type.replace(/_/g, ' ')}
              </p>
            </div>
          </div>

          {/* Minimum Amount */}
          {promotion.minimum_amount && (
            <div className="flex items-start gap-3">
              <span className="text-lg">💰</span>
              <div>
                <p className="text-sm text-gray-600">Minimum Purchase</p>
                <p className="font-semibold text-gray-800">${promotion.minimum_amount.toFixed(2)}</p>
              </div>
            </div>
          )}

          {/* Minimum Quantity */}
          {promotion.minimum_quantity && (
            <div className="flex items-start gap-3">
              <span className="text-lg">📊</span>
              <div>
                <p className="text-sm text-gray-600">Minimum Items</p>
                <p className="font-semibold text-gray-800">{promotion.minimum_quantity} items</p>
              </div>
            </div>
          )}

          {/* Discount/Benefit */}
          {promotion.discount_type && (
            <div className="flex items-start gap-3">
              <span className="text-lg">✨</span>
              <div>
                <p className="text-sm text-gray-600">Benefit</p>
                <p className="font-semibold text-green-600">
                  {promotion.discount_type === 'percentage' && `${promotion.discount_value}% OFF`}
                  {promotion.discount_type === 'fixed' && `$${promotion.discount_value.toFixed(2)} OFF`}
                  {promotion.discount_type === 'free_item' && 'GET FREE ITEM'}
                </p>
              </div>
            </div>
          )}

          {/* Valid Until */}
          {promotion.end_date && (
            <div className="flex items-start gap-3">
              <span className="text-lg">⏰</span>
              <div>
                <p className="text-sm text-gray-600">Valid Until</p>
                <p className="font-semibold text-gray-800">
                  {new Date(promotion.end_date).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric'
                  })}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* CTA Button */}
        <Link
          href="/products"
          className="block w-full text-center bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2 rounded-lg transition"
        >
          Shop Now
        </Link>
      </div>
    </div>
  );
}
