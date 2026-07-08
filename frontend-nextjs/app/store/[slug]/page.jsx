'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import ProductCard from '@/components/ProductCard';

export default function SellerStorefrontPage() {
  const { slug } = useParams();
  const { addItem } = useCart();
  const [seller, setSeller] = useState(null);
  const [products, setProducts] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('products');

  useEffect(() => {
    if (slug) {
      fetchSellerProfile();
    }
  }, [slug]);

  const fetchSellerProfile = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/stores/public/${slug}`);
      const data = await res.json();
      
      if (data.success) {
        setSeller(data.data?.seller || null);
        setProducts(Array.isArray(data.data?.products) ? data.data.products : []);
        setReviews(Array.isArray(data.data?.reviews) ? data.data.reviews : []);
        setError('');
      } else {
        setSeller(null);
        setProducts([]);
        setReviews([]);
        setError(data.message || 'Seller not found');
      }
    } catch (err) {
      setSeller(null);
      setProducts([]);
      setReviews([]);
      setError('Error loading seller profile');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = (product) => {
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      sale_price: product.sale_price,
      primary_image: product.image_url,
      slug: product.id
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-gray-400">Loading seller profile...</div>
      </div>
    );
  }

  if (error || !seller) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-400 text-lg mb-4">{error || 'Seller not found'}</p>
          <Link href="/products" className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition">
            Back to Products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900">
      {/* Banner */}
      {seller.banner_url && (
        <div className="h-48 bg-gray-800 overflow-hidden">
          <img 
            src={seller.banner_url} 
            alt={seller.store_name}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Seller Info */}
      <div className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 py-8">
          <div className="flex flex-col md:flex-row gap-6 items-start md:items-center">
            
            {/* Logo */}
            {seller.logo_url && (
              <div className="w-24 h-24 bg-gray-700 rounded-full overflow-hidden flex-shrink-0">
                <img 
                  src={seller.logo_url} 
                  alt={seller.store_name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Details */}
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <h1 className="text-3xl font-bold text-white">{seller.store_name}</h1>
                {seller.is_verified && (
                  <span className="px-2 py-1 bg-green-600 text-white text-xs rounded">✓ Verified</span>
                )}
              </div>
              
              <p className="text-gray-400 mb-3">{seller.description}</p>

              <div className="flex flex-wrap gap-4 text-sm">
                <div>
                  <span className="text-gray-400">Rating: </span>
                  <span className="text-yellow-400 font-bold">⭐ {seller.rating || 5.0}/5</span>
                </div>
                <div>
                  <span className="text-gray-400">Reviews: </span>
                  <span className="text-white font-bold">{seller.total_reviews || 0}</span>
                </div>
                <div>
                  <span className="text-gray-400">Sales: </span>
                  <span className="text-white font-bold">{seller.total_sales || 0}</span>
                </div>
                <div>
                  <span className="text-gray-400">Products: </span>
                  <span className="text-white font-bold">{products && Array.isArray(products) ? products.length : 0}</span>
                </div>
              </div>

              {seller.email && (
                <p className="text-gray-400 mt-3 text-sm">
                  📧 {seller.email}
                </p>
              )}

              {seller.phone && (
                <p className="text-gray-400 text-sm">
                  📞 {seller.phone}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex gap-4 mb-8 border-b border-gray-700">
          <button
            onClick={() => setActiveTab('products')}
            className={`px-6 py-3 font-semibold transition ${
              activeTab === 'products'
                ? 'text-green-400 border-b-2 border-green-400'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Products ({products.length})
          </button>
          <button
            onClick={() => setActiveTab('reviews')}
            className={`px-6 py-3 font-semibold transition ${
              activeTab === 'reviews'
                ? 'text-green-400 border-b-2 border-green-400'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Reviews ({reviews.length})
          </button>
          <button
            onClick={() => setActiveTab('about')}
            className={`px-6 py-3 font-semibold transition ${
              activeTab === 'about'
                ? 'text-green-400 border-b-2 border-green-400'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            About
          </button>
        </div>

        {/* Products Tab */}
        {activeTab === 'products' && (
          <div>
            {products.length === 0 ? (
              <p className="text-gray-400 text-center py-8">No products yet</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {products.map((product) => (
                  <div key={product.id} className="bg-gray-800 rounded-lg overflow-hidden hover:shadow-lg transition">
                    <Link href={`/products/${product.id}`}>
                      <div className="relative h-48 bg-gray-700">
                        {product.image_url ? (
                          <img 
                            src={product.image_url} 
                            alt={product.name}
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
                      <Link href={`/products/${product.id}`}>
                        <h3 className="text-white font-semibold line-clamp-2 hover:text-green-400 transition cursor-pointer mb-1">
                          {product.name}
                        </h3>
                      </Link>

                      <div className="flex items-center justify-between mb-3">
                        <div>
                          {product.sale_price ? (
                            <>
                              <span className="text-gray-500 line-through">${product.price}</span>
                              <span className="text-green-400 font-bold ml-2">${product.sale_price}</span>
                            </>
                          ) : (
                            <span className="text-green-400 font-bold">${product.price}</span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => handleAddToCart(product)}
                        className="w-full px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition"
                      >
                        Add to Cart
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Reviews Tab */}
        {activeTab === 'reviews' && (
          <div>
            {reviews.length === 0 ? (
              <p className="text-gray-400 text-center py-8">No reviews yet</p>
            ) : (
              <div className="space-y-4">
                {reviews.map((review) => (
                  <div key={review.id} className="bg-gray-800 p-4 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="text-white font-semibold">{review.first_name} {review.last_name}</p>
                        <p className="text-yellow-400">{'⭐'.repeat(review.rating)}</p>
                      </div>
                      <p className="text-gray-400 text-sm">
                        {new Date(review.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    {review.title && (
                      <p className="text-green-400 font-semibold mb-1">{review.title}</p>
                    )}
                    <p className="text-gray-300">{review.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* About Tab */}
        {activeTab === 'about' && (
          <div className="bg-gray-800 p-6 rounded-lg">
            <h2 className="text-2xl font-bold text-white mb-4">About {seller.store_name}</h2>
            
            <div className="space-y-3 text-gray-300">
              {seller.description && (
                <>
                  <h3 className="text-white font-semibold">Description</h3>
                  <p>{seller.description}</p>
                </>
              )}

              {seller.address && (
                <>
                  <h3 className="text-white font-semibold mt-4">Address</h3>
                  <p>{seller.address}</p>
                  {seller.city && <p>{seller.city}, {seller.state} {seller.postal_code} {seller.country}</p>}
                </>
              )}

              <h3 className="text-white font-semibold mt-4">Contact</h3>
              {seller.email && <p>📧 Email: {seller.email}</p>}
              {seller.phone && <p>📞 Phone: {seller.phone}</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
