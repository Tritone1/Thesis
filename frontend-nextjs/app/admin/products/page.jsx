'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AdminProducts() {
  const { user } = useAuth();
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Admin-only guard - redirect sellers and non-admins
  useEffect(() => {
    if (user && user.role !== 'admin') {
      router.push('/');
    }
  }, [user, router]);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const response = await fetch(`http://localhost:4000/api/admin/products?page=${page}`, {
          credentials: 'include',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          setProducts(data.data.products);
          setTotalPages(data.data.pagination.totalPages);
        }
      } catch (error) {
        console.error('Failed to fetch products:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchProducts();
    }
  }, [user, page]);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Products Management</h1>
        <button className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded font-semibold">
          + Add Product
        </button>
      </div>

      {/* Products Table */}
      <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
        {loading ? (
          <div className="p-6 text-center">Loading products...</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-700 border-b border-gray-600">
                  <tr>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Product Name</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">SKU</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Category</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Price</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Stock</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Rating</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Status</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id} className="border-b border-gray-700 hover:bg-gray-700 transition">
                      <td className="py-4 px-6">
                        <p className="font-semibold">{product.name}</p>
                        <p className="text-xs text-gray-400 truncate">{product.description}</p>
                      </td>
                      <td className="py-4 px-6 font-mono text-sm">{product.sku}</td>
                      <td className="py-4 px-6 text-sm">{product.category_name || 'N/A'}</td>
                      <td className="py-4 px-6">
                        <div className="text-sm">
                          {product.sale_price && (
                            <span className="line-through text-gray-400">
                              ${(Number(product.price) || 0).toFixed(2)}
                            </span>
                          )}
                          <p className="font-bold text-green-400">
                            ${(Number(product.sale_price || product.price) || 0).toFixed(2)}
                          </p>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="text-sm">
                          <p className="font-semibold">{product.stock_quantity || 0}</p>
                          <p className={`text-xs ${
                            product.in_stock ? 'text-green-400' : 'text-red-400'
                          }`}>
                            {product.in_stock ? 'In Stock' : 'Out of Stock'}
                          </p>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <p className="font-semibold">⭐ {(Number(product.average_rating) || 0).toFixed(1)}</p>
                        <p className="text-xs text-gray-400">{product.review_count || 0} reviews</p>
                      </td>
                      <td className="py-4 px-6">
                        <span className={`px-3 py-1 rounded text-xs font-semibold ${
                          product.featured ? 'bg-purple-900 text-purple-300' : 'bg-gray-700 text-gray-300'
                        }`}>
                          {product.featured ? 'Featured' : 'Regular'}
                        </span>
                      </td>
                      <td className="py-4 px-6 space-x-2">
                        <button className="text-blue-400 hover:text-blue-300 text-sm font-semibold">
                          Edit
                        </button>
                        <button className="text-red-400 hover:text-red-300 text-sm font-semibold">
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="bg-gray-700 px-6 py-4 flex justify-between items-center">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="px-4 py-2 bg-gray-600 rounded disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-gray-300">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="px-4 py-2 bg-gray-600 rounded disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
