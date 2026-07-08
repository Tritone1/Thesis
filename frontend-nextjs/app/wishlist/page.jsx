'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import ProductCard from '@/components/ProductCard';

export default function WishlistPage() {
  const { token } = useAuth();
  const { addItem } = useCart();
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      return;
    }
    fetchWishlist();
  }, [token]);

  const fetchWishlist = async () => {
    try {
      const res = await fetch('/api/wishlist', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (data.success) {
        setWishlist(data.data);
      } else {
        setError(data.message || 'Failed to load wishlist');
      }
    } catch (err) {
      setError('Error loading wishlist');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const removeFromWishlist = async (productId) => {
    try {
      const res = await fetch(`/api/wishlist/${productId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!res.ok) {
        throw new Error(`Failed to remove: ${res.status}`);
      }

      const data = await res.json();
      if (data.success) {
        setWishlist(wishlist.filter(item => item.product_id !== productId));
        setError('');
      } else {
        setError(data.message || 'Failed to remove from wishlist');
      }
    } catch (err) {
      console.error('Error removing from wishlist:', err);
      setError('Error removing from wishlist');
    }
  };

  const handleAddToCart = (product) => {
    addItem({
      id: product.product_id,
      name: product.name,
      price: product.price,
      sale_price: product.sale_price,
      primary_image: product.image_url,
      slug: product.product_id
    });
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-white mb-4">Your Wishlist</h1>
          <p className="text-gray-400 mb-6">Please login to view your wishlist</p>
          <Link href="/login" className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition">
            Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-8">❤️ My Wishlist</h1>

        {error && (
          <div className="bg-red-900 text-red-100 p-4 rounded-lg mb-4">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center items-center h-96">
            <div className="text-gray-400">Loading wishlist...</div>
          </div>
        ) : wishlist.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400 text-lg mb-4">Your wishlist is empty</p>
            <Link 
              href="/products" 
              className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg inline-block transition"
            >
              Continue Shopping
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {wishlist.map((item) => (
                <div key={item.id} className="bg-gray-800 rounded-lg overflow-hidden hover:shadow-lg transition">
                  {(() => {
                    const sellerName = [item.seller_first_name, item.seller_last_name].filter(Boolean).join(' ');
                    const productStoreName = item.store_name || item.storeName || sellerName;

                    return (
                      <>
                  <Link href={`/products/${item.product_id}`}>
                    <div className="relative h-48 bg-gray-700">
                      {item.image_url ? (
                        <img 
                          src={item.image_url} 
                          alt={item.name}
                          className="w-full h-full object-cover hover:scale-105 transition"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-500">
                          No image
                        </div>
                      )}
                    </div>
                  </Link>
                  
                  <div className="p-4">
                    <Link href={`/products/${item.product_id}`}>
                      <h3 className="text-white font-semibold line-clamp-2 hover:text-green-400 transition cursor-pointer">
                        {item.name}
                      </h3>
                    </Link>
                    
                    {productStoreName && (
                      <p className="text-gray-400 text-sm mb-2 line-clamp-1">{productStoreName}</p>
                    )}

                    <div className="flex items-center justify-between mb-4">
                      <div>
                        {item.sale_price ? (
                          <>
                            <span className="text-gray-500 line-through">${item.price}</span>
                            <span className="text-green-400 font-bold ml-2">${item.sale_price}</span>
                          </>
                        ) : (
                          <span className="text-green-400 font-bold">${item.price}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleAddToCart(item)}
                        className="flex-1 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition"
                      >
                        Add to Cart
                      </button>
                      <button
                        onClick={() => removeFromWishlist(item.product_id)}
                        className="flex-1 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                      </>
                    );
                  })()}
                </div>
              ))}
            </div>

            <div className="mt-8">
              <p className="text-gray-400">
                Total items in wishlist: {wishlist.length}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
