'use client';

import { useEffect, useState } from 'react';
import { useBackInStockNotifications } from '../hooks/useBackInStock';
import { useAuth } from '../context/AuthContext';
import { useRouter } from 'next/navigation';

export default function BackInStockSubscriber({ productId, inStock = true, productName = 'Product' }) {
  const { subscribed, loading, checkSubscription, subscribe, unsubscribe } = useBackInStockNotifications();
  const { user } = useAuth();
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);

  // Check subscription status on mount
  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (token && !inStock) {
      checkSubscriptionStatus();
    } else {
      setIsChecking(false);
    }
  }, [productId, inStock]);

  const checkSubscriptionStatus = async () => {
    const token = localStorage.getItem('authToken');
    if (token) {
      const result = await checkSubscription(productId, token);
      setIsChecking(false);
    } else {
      setIsChecking(false);
    }
  };

  const handleToggleNotification = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('authToken');

    if (!token) {
      alert('Please log in to manage notifications');
      router.push('/login');
      return;
    }

    if (subscribed) {
      const success = await unsubscribe(productId, token);
      if (success) {
        alert('Unsubscribed from notifications');
      }
    } else {
      const success = await subscribe(productId, token);
      if (success) {
        alert('You will receive an email when this product is back in stock!');
      }
    }
  };

  // Only show if product is out of stock
  if (inStock || isChecking) return null;

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 my-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-amber-900">Out of Stock</h3>
          <p className="text-sm text-amber-700 mt-1">
            Get notified when {productName} is back in stock
          </p>
        </div>
        <button
          onClick={handleToggleNotification}
          disabled={loading}
          className={`px-6 py-2 rounded font-medium transition-all whitespace-nowrap ml-4 ${
            subscribed
              ? 'bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50'
              : 'bg-white hover:bg-amber-100 text-amber-600 border border-amber-600 disabled:opacity-50'
          }`}
        >
          {loading ? (
            <span className="inline-block animate-spin">⟳</span>
          ) : subscribed ? (
            '✓ Subscribed'
          ) : (
            'Notify Me'
          )}
        </button>
      </div>

      {subscribed && (
        <p className="text-xs text-amber-700 mt-3 italic">
          📧 You'll receive an email notification as soon as this item is back in stock
        </p>
      )}
    </div>
  );
}
