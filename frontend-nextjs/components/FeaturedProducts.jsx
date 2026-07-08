'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';

export default function FeaturedProducts() {
  const { addItem } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        const res = await fetch('/api/search/featured?limit=8');
        const data = await res.json();
        setProducts(data.success && Array.isArray(data.data) ? data.data : []);
      } catch (err) {
        console.error('Failed to load featured products:', err);
        setProducts([]);
      } finally {
        setLoading(false);
      }
    };

    fetchFeatured();
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="text-gray-500 text-center">Loading top rated products...</div>
      </div>
    );
  }

  if (!Array.isArray(products) || products.length === 0) {
    return null;
  }

  const handleAddToCart = (product) => {
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      sale_price: product.sale_price,
      primary_image: product.image_url,
      slug: product.id,
    });
  };

  return (
    <section className="max-w-7xl mx-auto px-4 py-12">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-bold text-gray-900">Featured Products</h2>
          <p className="text-gray-600 mt-1">Best products for you</p>
        </div>
        <Link
          href="/search?sort=popular"
          className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition font-semibold"
        >
          View All
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
        {products.map((product) => {
          const sellerName = [product.seller_first_name, product.seller_last_name].filter(Boolean).join(' ');
          const productStoreName = product.store_name || product.storeName || sellerName;
          const rating = Number(product.average_rating || 0);
          const reviewCount = Number(product.review_count || 0);
          const price = Number(product.sale_price || product.price);
          const hasDiscount = product.sale_price && Number(product.sale_price) < Number(product.price);

          return (
            <div key={product.id} className="bg-white rounded-lg overflow-hidden border border-gray-200 shadow hover:shadow-lg transition">
              <Link href={`/products/${product.id}`}>
                <div className="relative h-44 bg-gray-100 overflow-hidden group">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-400 font-semibold">
                      No image
                    </div>
                  )}
                  <div className="absolute top-3 right-3 bg-white text-gray-900 px-2.5 py-1 rounded text-xs font-bold shadow">
                    {rating.toFixed(1)} ({reviewCount})
                  </div>
                </div>
              </Link>

              <div className="p-4">
                <Link href={`/products/${product.id}`}>
                  <h3 className="text-gray-900 font-bold line-clamp-2 hover:text-blue-600 transition cursor-pointer">
                    {product.name}
                  </h3>
                </Link>

                {productStoreName && (
                  <Link
                    href={product.store_name ? `/store/${product.store_name}` : `/products/${product.id}`}
                    className="text-gray-600 text-sm hover:text-blue-600 transition block mt-1 line-clamp-1"
                  >
                    {productStoreName}
                  </Link>
                )}

                <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-100">
                  <div>
                    {hasDiscount ? (
                      <>
                        <span className="text-gray-500 line-through text-xs">${Number(product.price).toFixed(2)}</span>
                        <span className="text-gray-900 font-bold ml-2">${price.toFixed(2)}</span>
                      </>
                    ) : (
                      <span className="text-gray-900 font-bold">${price.toFixed(2)}</span>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => handleAddToCart(product)}
                  className="w-full mt-3 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-bold transition"
                >
                  Add to Cart
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
