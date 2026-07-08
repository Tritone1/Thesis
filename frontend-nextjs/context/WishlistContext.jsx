'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';

const WishlistContext = createContext();

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const [wishlistItems, setWishlistItems] = useState([]);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Load wishlist from localStorage on mount
  useEffect(() => {
    try {
      const cachedWishlist = localStorage.getItem('wishlist_items');
      if (cachedWishlist) {
        const items = JSON.parse(cachedWishlist);
        setWishlistItems(items);
        console.log('💾 Wishlist loaded from localStorage:', items.length, 'items');
      } else {
        console.log('💾 No cached wishlist found in localStorage');
      }
    } catch (err) {
      console.error('❌ Failed to load cached wishlist:', err);
    }
  }, []);

  // Fetch wishlist items
  const fetchWishlist = useCallback(async (page = 1, limit = 12) => {
    if (!user?.id) {
      console.log('⚠️ No user ID, skipping wishlist fetch');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const token = localStorage.getItem('auth_token');
      
      if (!token) {
        console.warn('⚠️ No auth token found in localStorage!');
        setError('Please log in to view your wishlist');
        return;
      }
      
      console.log('🔐 Fetching wishlist with token:', !!token, 'for user:', user?.id);
      console.log('💾 Current localStorage items:', wishlistItems.length);
      
      const response = await fetch(`/api/wishlist?page=${page}&limit=${limit}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      console.log('📡 Wishlist API response status:', response.status);

      if (response.status === 401) {
        console.warn('⚠️ Token expired. Clearing auth.');
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        setError('Session expired. Please log in again.');
        return;
      }

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(`HTTP ${response.status}: ${errData.message || 'Failed to fetch wishlist'}`);
      }
      
      const data = await response.json();
      const items = data.data || [];
      console.log('📥 Wishlist data received from API:', items.length, 'items');
      
      // IMPORTANT: If API returns 0 items but localStorage has items, 
      // keep localStorage items (they may not be synced to DB yet)
      if (items.length === 0 && wishlistItems.length > 0) {
        console.warn('⚠️ API returned 0 items but localStorage has', wishlistItems.length, 'items - keeping cached items');
        setWishlistCount(wishlistItems.length);
        return;
      }
      
      setWishlistItems(items);
      setWishlistCount(data.pagination?.total || 0);
      
      // Save to localStorage for persistence
      try {
        localStorage.setItem('wishlist_items', JSON.stringify(items));
        console.log('💾 Wishlist saved to localStorage:', items.length, 'items');
      } catch (err) {
        console.error('❌ Failed to save wishlist to localStorage:', err);
      }
    } catch (err) {
      const errorMsg = err.message || 'Unknown error';
      setError(errorMsg);
      console.error('❌ Wishlist fetch error:', errorMsg);
    } finally {
      setLoading(false);
    }
  }, [user?.id, user, wishlistItems.length]);

  // Get wishlist count
  const fetchWishlistCount = useCallback(async () => {
    const token = localStorage.getItem('auth_token');
    if (!user?.id || !token) return;

    try {
      const response = await fetch('/api/wishlist/count', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) throw new Error('Failed to fetch wishlist count');
      const data = await response.json();
      setWishlistCount(data.count || 0);
    } catch (err) {
      // Silently fail for unauthenticated requests
      if (err.message !== 'Failed to fetch wishlist count') {
        console.error('Wishlist count error:', err);
      }
    }
  }, [user]);

  // Check if product is in wishlist
  const isInWishlist = useCallback(async (productId) => {
    if (!user?.id || !productId) return false;

    try {
      const response = await fetch(`/api/wishlist/check/${productId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        }
      });

      if (!response.ok) return false;
      const data = await response.json();
      return data.inWishlist;
    } catch (err) {
      console.error('Wishlist check error:', err);
      return false;
    }
  }, [user]);

  // Add to wishlist
  const addToWishlist = useCallback(async (productId, notes = null) => {
    if (!user?.id) {
      setError('Please login to add items to wishlist');
      return false;
    }

    try {
      setError(null);
      const token = localStorage.getItem('auth_token');
      console.log('🔐 Auth token available:', !!token);
      console.log('📦 Adding product to wishlist:', productId);

      const response = await fetch('/api/wishlist/add', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ productId, notes })
      });

      const data = await response.json();
      console.log('📡 Add to wishlist response:', data);

      if (!response.ok) throw new Error(data.message || 'Failed to add to wishlist');
      
      // Immediately refresh wishlist from API
      console.log('🔄 Syncing wishlist from API...');
      await fetchWishlist();
      return true;
    } catch (err) {
      setError(err.message);
      console.error('❌ Add to wishlist error:', err);
      return false;
    }
  }, [user, fetchWishlist]);

  // Remove from wishlist
  const removeFromWishlist = useCallback(async (productId) => {
    if (!user?.id) return false;

    try {
      setError(null);
      const response = await fetch(`/api/wishlist/remove/${productId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to remove from wishlist');
      
      // Update state and localStorage
      const updatedItems = wishlistItems.filter(item => item.product_id !== productId);
      setWishlistItems(updatedItems);
      try {
        localStorage.setItem('wishlist_items', JSON.stringify(updatedItems));
      } catch (err) {
        console.error('Failed to update localStorage:', err);
      }
      
      await fetchWishlistCount();
      return true;
    } catch (err) {
      setError(err.message);
      console.error('Remove from wishlist error:', err);
      return false;
    }
  }, [user, wishlistItems, fetchWishlistCount]);

  // Update wishlist item notes
  const updateNotes = useCallback(async (productId, notes) => {
    if (!user?.id) return false;

    try {
      setError(null);
      const response = await fetch(`/api/wishlist/notes/${productId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        },
        body: JSON.stringify({ notes })
      });

      if (!response.ok) throw new Error('Failed to update notes');
      
      const updatedItems = wishlistItems.map(item =>
        item.product_id === productId ? { ...item, notes } : item
      );
      setWishlistItems(updatedItems);
      
      // Update localStorage
      try {
        localStorage.setItem('wishlist_items', JSON.stringify(updatedItems));
      } catch (err) {
        console.error('Failed to update localStorage:', err);
      }
      
      return true;
    } catch (err) {
      setError(err.message);
      console.error('Update notes error:', err);
      return false;
    }
  }, [user, wishlistItems]);

  // Clear wishlist
  const clearWishlist = useCallback(async () => {
    if (!user?.id) return false;

    try {
      setError(null);
      const response = await fetch('/api/wishlist/clear', {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        }
      });

      if (!response.ok) throw new Error('Failed to clear wishlist');
      
      setWishlistItems([]);
      setWishlistCount(0);
      
      // Clear localStorage
      try {
        localStorage.removeItem('wishlist_items');
      } catch (err) {
        console.error('Failed to clear localStorage:', err);
      }
      
      return true;
    } catch (err) {
      setError(err.message);
      console.error('Clear wishlist error:', err);
      return false;
    }
  }, [user]);

  // Load wishlist on user change
  useEffect(() => {
    if (user?.id) {
      console.log('👤 User logged in, fetching wishlist for user:', user.id);
      console.log('⏳ Current cached items:', wishlistItems.length);
      // Add small delay to ensure auth token is fully available
      const timer = setTimeout(() => {
        fetchWishlist();
      }, 100);
      return () => clearTimeout(timer);
    } else {
      console.log('👤 User not logged in or logged out');
    }
  }, [user?.id, fetchWishlist]);

  const value = {
    wishlistItems,
    wishlistCount,
    loading,
    error,
    fetchWishlist,
    fetchWishlistCount,
    isInWishlist,
    addToWishlist,
    removeFromWishlist,
    updateNotes,
    clearWishlist
  };

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within WishlistProvider');
  }
  return context;
}
