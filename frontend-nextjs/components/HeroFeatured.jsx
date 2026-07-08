'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';

export default function HeroFeatured({ limit = 1 }) {
  const { addItem } = useCart();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const fetchFeatured = async () => {
      try {
        const res = await fetch(`/api/search/featured?limit=${limit}`);
        const data = await res.json();
        // support shapes: { success, data: [...] } or { data: { products: [...] } }
        const items = data?.data || data?.data?.products || [];
        if (Array.isArray(items) && items.length > 0 && mounted) {
          setProduct(items[0]);
        } else if (mounted) {
          setProduct(null);
        }
      } catch (err) {
        console.error('HeroFeatured load failed', err);
        if (mounted) setProduct(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchFeatured();
    return () => { mounted = false; };
  }, [limit]);

  if (loading) {
    return (
      <div className="bg-gray-100 rounded-lg h-96 flex items-center justify-center">
        <div className="text-gray-400">Loading featured...</div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="bg-gray-100 rounded-lg h-96 flex items-center justify-center">
        <div className="text-gray-400">No featured items yet</div>
      </div>
    );
  }

  const handleAddToCart = () => {
    addItem({
      id: product.id,
      name: product.name,
      price: product.price,
      sale_price: product.sale_price,
      primary_image: product.image_url,
      slug: product.id
    });
  };

  const sellerName = [product.seller_first_name, product.seller_last_name].filter(Boolean).join(' ');
  const productStoreName = product.store_name || product.storeName || sellerName;

  return (
    <div className="bg-gray-100 rounded-lg h-96 p-4 flex">
      <Link href={`/products/${product.id}`} className="flex-shrink-0 w-1/2 mr-4 overflow-hidden rounded">
        {product.image_url ? (
          <img src={product.image_url} alt={product.name} className="w-full h-full object-cover rounded" />
        ) : (
          <div className="w-full h-full bg-gray-200 flex items-center justify-center text-gray-500">No image</div>
        )}
      </Link>

      <div className="flex-1 flex flex-col justify-center">
        <h3 className="text-2xl font-bold text-gray-900 line-clamp-2">{product.name}</h3>
        {productStoreName && (
          <p className="text-sm text-gray-600 mt-2 line-clamp-2">{productStoreName}</p>
        )}

        <div className="mt-4">
          {product.sale_price ? (
            <div>
              <span className="text-gray-500 line-through mr-2">${Number(product.price).toFixed(2)}</span>
              <span className="text-green-600 font-bold">${Number(product.sale_price).toFixed(2)}</span>
            </div>
          ) : (
            <div className="text-green-600 font-bold">${Number(product.price).toFixed(2)}</div>
          )}
        </div>

        <div className="mt-4 flex gap-3">
          <button onClick={handleAddToCart} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded">
            Add to Cart
          </button>
          <Link href={`/products/${product.id}`} className="px-4 py-2 border border-gray-300 rounded text-gray-700">
            View
          </Link>
        </div>
      </div>
    </div>
  );
}
