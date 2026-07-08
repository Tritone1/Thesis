'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function NotificationsPage() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const fetchSubscriptions = async () => {
    try {
      const token = localStorage.getItem('authToken');
      if (!token) {
        router.push('/login');
        return;
      }

      const response = await fetch('/api/notifications/back-in-stock/subscriptions', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();
      if (data.success) {
        setSubscriptions(data.data || []);
      }
    } catch (error) {
      console.error('Error fetching subscriptions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUnsubscribe = async (productId) => {
    try {
      const token = localStorage.getItem('authToken');
      const response = await fetch('/api/notifications/back-in-stock/unsubscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ productId })
      });

      if (response.ok) {
        setSubscriptions(subscriptions.filter(s => s.product_id !== productId));
        alert('Unsubscribed successfully');
      }
    } catch (error) {
      console.error('Error unsubscribing:', error);
      alert('Failed to unsubscribe');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Back-in-Stock Notifications</h1>
          <p className="text-gray-600 mt-2">Manage your product notifications</p>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
          </div>
        ) : subscriptions.length > 0 ? (
          <div className="grid gap-4">
            {subscriptions.map((sub) => (
              <div key={sub.id} className="bg-white rounded-lg shadow p-4 flex items-center justify-between">
                {/* Product Info */}
                <div className="flex items-center gap-4 flex-1">
                  {sub.image && (
                    <img 
                      src={sub.image} 
                      alt={sub.name}
                      className="w-16 h-16 object-cover rounded"
                    />
                  )}
                  <div>
                    <Link 
                      href={`/products/${sub.product_id}`}
                      className="font-semibold text-gray-900 hover:text-indigo-600 line-clamp-1"
                    >
                      {sub.name}
                    </Link>
                    <p className="text-sm text-gray-600 mt-1">
                      💰 ${parseFloat(sub.sale_price || sub.price).toFixed(2)}
                    </p>
                    {sub.notification_sent && (
                      <p className="text-xs text-green-600 mt-1">✓ Notification sent</p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2 ml-4">
                  <Link
                    href={`/products/${sub.product_id}`}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded font-medium transition-colors"
                  >
                    View
                  </Link>
                  <button
                    onClick={() => handleUnsubscribe(sub.product_id)}
                    className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-900 rounded font-medium transition-colors"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow p-12 text-center">
            <div className="text-6xl mb-4">🔔</div>
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">No Notifications</h2>
            <p className="text-gray-600 mb-6">
              You haven't subscribed to any back-in-stock notifications yet.
            </p>
            <Link
              href="/products"
              className="inline-block px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg transition-colors"
            >
              Browse Products
            </Link>
          </div>
        )}

        {/* Back Link */}
        <div className="mt-8">
          <Link
            href="/dashboard"
            className="text-indigo-600 hover:text-indigo-700 font-medium"
          >
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
