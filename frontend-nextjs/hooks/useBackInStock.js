'use client';

import { useState, useEffect } from 'react';

export function useBackInStockNotifications() {
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  const checkSubscription = async (productId, token) => {
    if (!token) return false;
    try {
      const response = await fetch(`/api/notifications/back-in-stock/check/${productId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      return data.subscribed || false;
    } catch (err) {
      console.error('Error checking subscription:', err);
      return false;
    }
  };

  const subscribe = async (productId, token) => {
    if (!token) {
      alert('Please log in to subscribe to notifications');
      return false;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/notifications/back-in-stock/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ productId })
      });

      const data = await response.json();
      if (data.success) {
        setSubscribed(true);
        return true;
      } else {
        alert(data.message || 'Failed to subscribe');
        return false;
      }
    } catch (err) {
      console.error('Error subscribing:', err);
      alert('Error subscribing to notifications');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const unsubscribe = async (productId, token) => {
    if (!token) return false;

    setLoading(true);
    try {
      const response = await fetch('/api/notifications/back-in-stock/unsubscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ productId })
      });

      const data = await response.json();
      if (data.success) {
        setSubscribed(false);
        return true;
      } else {
        alert(data.message || 'Failed to unsubscribe');
        return false;
      }
    } catch (err) {
      console.error('Error unsubscribing:', err);
      alert('Error unsubscribing');
      return false;
    } finally {
      setLoading(false);
    }
  };

  return {
    subscribed,
    setSubscribed,
    loading,
    checkSubscription,
    subscribe,
    unsubscribe
  };
}
