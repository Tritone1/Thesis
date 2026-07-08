'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';

export default function ComparePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [specs, setSpecs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedProducts, setSelectedProducts] = useState([]);

  useEffect(() => {
    // Get product IDs from URL query params
    const ids = searchParams.getAll('id');
    if (ids.length < 2) {
      setError('Please select at least 2 products to compare');
      setLoading(false);
      return;
    }
    setSelectedProducts(ids);
    loadComparison(ids);
  }, [searchParams]);

  const loadComparison = async (productIds) => {
    try {
      console.log('🔄 Loading comparison for products:', productIds);
      setLoading(true);
      
      const response = await fetch('/api/comparison/compare', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ productIds })
      });

      console.log('📊 Response status:', response.status);
      
      const data = await response.json();
      console.log('📦 Response data:', data);
      
      if (data.success) {
        console.log('✅ Comparison loaded successfully');
        setProducts(data.data.products);
        setSpecs(data.data.specs);
        setError('');
      } else {
        console.error('❌ API returned error:', data.message);
        setError(data.message || 'Failed to load comparison');
      }
    } catch (err) {
      console.error('❌ Network/Parse Error:', err);
      console.error('Error details:', {
        message: err.message,
        stack: err.stack
      });
      setError(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const removeProduct = (productId) => {
    if (products.length <= 2) {
      setError('You need at least 2 products to compare');
      return;
    }
    const newProducts = products.filter(p => p.id !== productId);
    setProducts(newProducts);
    const newIds = selectedProducts.filter(id => id !== productId);
    setSelectedProducts(newIds);
    loadComparison(newIds);
  };

  const addProductToCart = async (productId) => {
    try {
      const response = await fetch('/api/cart', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        },
        body: JSON.stringify({ productId, quantity: 1 })
      });
      if (response.ok) {
        alert('Product added to cart!');
      }
    } catch (err) {
      console.error('Error adding to cart:', err);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h2 className="text-red-800 font-semibold mb-2">{error}</h2>
          <Link href="/products" className="text-red-600 hover:text-red-700 font-medium">
            Browse products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 py-8">
        <div className="max-w-7xl mx-auto px-4">
          <h1 className="text-3xl font-bold text-gray-900">Product Comparison</h1>
          <p className="text-gray-600 mt-2">Compare up to 4 products side by side</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 py-12">
        {/* Product Cards Header */}
        <div className="mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {products.map((product, idx) => (
              <div key={product.id} className="bg-white rounded-lg overflow-hidden shadow-sm">
                {/* Product Image */}
                <div className="relative h-48 bg-gray-100">
                  {product.images && product.images.length > 0 ? (
                    <img 
                      src={product.images[0].url} 
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gray-200 text-gray-400">
                      No image
                    </div>
                  )}
                  <button
                    onClick={() => removeProduct(product.id)}
                    className="absolute top-2 right-2 bg-red-500 hover:bg-red-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-lg"
                  >
                    ×
                  </button>
                </div>

                {/* Product Info */}
                <div className="p-4">
                  <Link href={`/products/${product.id}`}>
                    <h3 className="font-semibold text-gray-900 hover:text-indigo-600 line-clamp-2">
                      {product.name}
                    </h3>
                  </Link>

                  {/* Price */}
                  <div className="mt-3">
                    <div className="text-2xl font-bold text-indigo-600">
                      ${parseFloat(product.sale_price || product.price).toFixed(2)}
                    </div>
                    {product.sale_price && (
                      <div className="text-sm text-gray-500 line-through">
                        ${parseFloat(product.price).toFixed(2)}
                      </div>
                    )}
                  </div>

                  {/* Rating */}
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-yellow-500">★</span>
                    <span className="text-sm font-medium">
                      {product.avg_rating > 0 ? `${product.avg_rating}/5` : 'No ratings'}
                    </span>
                    <span className="text-xs text-gray-500">
                      ({product.review_count} reviews)
                    </span>
                  </div>

                  {/* Stock Status */}
                  <div className={`mt-3 text-sm font-medium ${product.in_stock ? 'text-green-600' : 'text-red-600'}`}>
                    {product.in_stock ? '✓ In Stock' : '✗ Out of Stock'}
                  </div>

                  {/* Add to Cart Button */}
                  <button
                    onClick={() => addProductToCart(product.id)}
                    disabled={!product.in_stock}
                    className={`w-full mt-4 py-2 rounded font-medium transition-colors ${
                      product.in_stock
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    }`}
                  >
                    Add to Cart
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Comparison Table */}
        {specs && (
          <div className="space-y-8">
            {Object.entries(specs.categories).map(([category, specs_list]) => (
              <div key={category} className="bg-white rounded-lg shadow-sm overflow-hidden">
                <h2 className="bg-gray-100 px-6 py-4 font-semibold text-gray-900 capitalize">
                  {category.replace('_', ' ')}
                </h2>

                <div className="overflow-x-auto">
                  <table className="w-full">
                    <tbody>
                      {specs_list.map((spec, idx) => (
                        <tr key={idx} className="border-t border-gray-200">
                          <td className="px-6 py-4 bg-gray-50 font-medium text-gray-900 w-[200px] align-top">
                            {spec.label}
                            {spec.unit && <span className="text-xs text-gray-500 block">{spec.unit}</span>}
                          </td>
                          {specs.products.map((product, pIdx) => (
                            <td key={pIdx} className="px-6 py-4 text-gray-700 text-sm lg:text-base">
                              <div className="font-medium">
                                {product[category]?.[spec.key] || 'N/A'}
                              </div>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Back Button */}
        <div className="mt-12">
          <Link
            href="/products"
            className="inline-block px-6 py-3 bg-gray-200 hover:bg-gray-300 text-gray-900 font-medium rounded-lg transition-colors"
          >
            ← Back to Products
          </Link>
        </div>
      </div>
    </div>
  );
}
