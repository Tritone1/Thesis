'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('auth_token');
}

export default function AdminSellersPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [sellers, setSellers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  // Admin-only guard - redirect sellers and non-admins
  useEffect(() => {
    if (user && user.role !== 'admin') {
      router.push('/');
    }
  }, [user, router]);

  const loadSellers = async () => {
    setLoading(true);
    setError('');
    try {
      const token = getToken();
      const res = await axios.get(`${API_URL}/admin/sellers`, {
        headers: { Authorization: `Bearer ${token}` },
        params: { page, search, limit: 10 }
      });
      setSellers(res.data.data.sellers);
      setPagination(res.data.data.pagination);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load sellers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSellers();
  }, [page, search]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white">Manage Sellers</h1>
        <p className="text-gray-400 mt-1">View and manage seller accounts</p>
      </div>

      {/* Search */}
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="Search by store name or email..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="flex-1 bg-gray-700 border border-gray-600 rounded-lg px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500"
        />
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-900/40 border border-red-700 rounded-lg p-4 text-red-400">
          ❌ {error}
        </div>
      )}

      {/* Sellers Table */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-red-500"></div>
            <p className="text-gray-400 mt-2">Loading sellers...</p>
          </div>
        ) : sellers.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-gray-400">No sellers found</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-700 border-b border-gray-600">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Store</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Owner Email</th>
                    <th className="px-4 py-3 text-center text-sm font-semibold text-gray-300">Products</th>
                    <th className="px-4 py-3 text-center text-sm font-semibold text-gray-300">Rating</th>
                    <th className="px-4 py-3 text-center text-sm font-semibold text-gray-300">Verified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {sellers.map((seller) => (
                    <tr key={seller.id} className="hover:bg-gray-700/50 transition">
                      <td className="px-4 py-3">
                        <div>
                          <p className="text-white font-medium">{seller.store_name}</p>
                          <p className="text-xs text-gray-500">{seller.city}, {seller.country}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-300 text-sm">
                        {seller.email}
                      </td>
                      <td className="px-4 py-3 text-center text-white">
                        {seller.product_count}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-yellow-400 font-semibold">
                          ⭐ {seller.rating || '0.0'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {seller.is_verified ? (
                          <span className="px-2 py-1 bg-green-900/40 text-green-400 rounded text-xs font-medium">
                            ✓ Verified
                          </span>
                        ) : (
                          <span className="px-2 py-1 bg-gray-600 text-gray-300 rounded text-xs font-medium">
                            Pending
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination?.totalPages > 1 && (
              <div className="bg-gray-700/50 px-4 py-3 flex items-center justify-between border-t border-gray-700">
                <p className="text-sm text-gray-400">
                  Page {pagination.page} of {pagination.totalPages}
                </p>
                <div className="flex gap-2">
                  <button
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setPage(page - 1)}
                    className="px-3 py-1 bg-gray-600 text-gray-300 rounded text-sm disabled:opacity-50"
                  >
                    ← Prev
                  </button>
                  <button
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage(page + 1)}
                    className="px-3 py-1 bg-gray-600 text-gray-300 rounded text-sm disabled:opacity-50"
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
