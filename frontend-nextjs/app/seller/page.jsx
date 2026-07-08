'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { sellerAPI } from '@/lib/api';

export default function SellerDashboard() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) { router.push('/login'); return; }
      // SELLERS ONLY - Admin users are not allowed here
      if (user?.role !== 'seller') { router.push('/dashboard'); return; }
      fetchStats();
    }
  }, [isAuthenticated, authLoading, user]);

  const fetchStats = async () => {
    try {
      const res = await sellerAPI.getStats();
      setStats(res.data);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto mb-3" />
          <p className="text-gray-500">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">Failed to load dashboard. Please try again.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4">

        {/* Seller-Only Header */}
        <div className="mb-6 bg-orange-50 border-l-4 border-orange-500 p-4 rounded flex items-center gap-3">
          <div className="text-2xl">🏪</div>
          <div className="flex-1">
            <h2 className="font-bold text-orange-900">Seller Dashboard</h2>
            <p className="text-sm text-orange-700">Only sellers can manage their store from this area</p>
          </div>
          <div className="text-right text-sm">
            <p className="text-orange-900">Role: <span className="font-bold">Seller 🏪</span></p>
          </div>
        </div>

        {/* Header */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-1">Seller Dashboard</h1>
            <p className="text-gray-500">Welcome back, {user?.first_name}!</p>
          </div>
          <div className="flex gap-3">
            <Link href="/seller/products" className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors text-sm">
              📦 Manage Products
            </Link>
            <Link href="/seller/orders" className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl font-medium transition-colors text-sm">
              🛒 View Orders
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl border border-green-100 shadow-sm p-5">
            <div className="text-3xl mb-2">💰</div>
            <p className="text-2xl font-bold text-green-600">${Number(stats.orders?.revenue || 0).toFixed(2)}</p>
            <p className="text-sm text-gray-500 mt-1">Total Revenue</p>
          </div>
          <div className="bg-white rounded-2xl border border-blue-100 shadow-sm p-5">
            <div className="text-3xl mb-2">📦</div>
            <p className="text-2xl font-bold text-blue-600">{stats.orders?.total || 0}</p>
            <p className="text-sm text-gray-500 mt-1">Total Orders</p>
          </div>
          <div className="bg-white rounded-2xl border border-yellow-100 shadow-sm p-5">
            <div className="text-3xl mb-2">⏳</div>
            <p className="text-2xl font-bold text-yellow-600">{stats.orders?.pending_count || 0}</p>
            <p className="text-sm text-gray-500 mt-1">Pending Orders</p>
          </div>
          <div className="bg-white rounded-2xl border border-purple-100 shadow-sm p-5">
            <div className="text-3xl mb-2">🛍️</div>
            <p className="text-2xl font-bold text-purple-600">{stats.products?.in_stock || 0}</p>
            <p className="text-sm text-gray-500 mt-1">Active Products</p>
          </div>
        </div>

        {/* Products Summary */}
        <div className="grid sm:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 text-center">
            <p className="text-3xl font-bold text-gray-900">{stats.products?.total || 0}</p>
            <p className="text-sm text-gray-500 mt-1">Total Products</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 text-center">
            <p className="text-3xl font-bold text-green-600">{stats.products?.in_stock || 0}</p>
            <p className="text-sm text-gray-500 mt-1">In Stock</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 text-center">
            <p className="text-3xl font-bold text-gray-900">{stats.products?.total_stock || 0}</p>
            <p className="text-sm text-gray-500 mt-1">Total Units</p>
          </div>
        </div>

        {/* Order Status Breakdown */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-8">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Order Status Overview</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-4 rounded-xl bg-yellow-50">
              <p className="text-2xl font-bold text-yellow-600">{stats.orders?.pending_count || 0}</p>
              <p className="text-sm text-gray-500">Pending</p>
            </div>
            <div className="text-center p-4 rounded-xl bg-blue-50">
              <p className="text-2xl font-bold text-blue-600">{stats.orders?.processing_count || 0}</p>
              <p className="text-sm text-gray-500">Processing</p>
            </div>
            <div className="text-center p-4 rounded-xl bg-green-50">
              <p className="text-2xl font-bold text-green-600">{stats.orders?.completed_count || 0}</p>
              <p className="text-sm text-gray-500">Completed</p>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Recent Orders */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Recent Orders</h2>
              <Link href="/seller/orders" className="text-sm text-blue-600 hover:underline">View all →</Link>
            </div>
            {!stats.recentOrders || stats.recentOrders.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-4xl mb-2">📭</div>
                <p className="text-gray-400 text-sm">No orders yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats.recentOrders.slice(0, 5).map((order) => (
                  <div key={order.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50">
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">Order #{order.id}</p>
                      <p className="text-xs text-gray-500">
                        {order.first_name} {order.last_name} · {new Date(order.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-gray-900 text-sm">${Number(order.total_amount || 0).toFixed(2)}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full capitalize font-medium ${
                        order.status === 'completed' ? 'bg-green-100 text-green-700' :
                        order.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                        order.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                        'bg-blue-100 text-blue-700'
                      }`}>{order.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top Products */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-900">Top Products</h2>
              <Link href="/seller/products" className="text-sm text-blue-600 hover:underline">Manage →</Link>
            </div>
            {!stats.topProducts || stats.topProducts.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-4xl mb-2">📦</div>
                <p className="text-gray-400 text-sm mb-3">No products yet</p>
                <Link href="/seller/products" className="inline-flex px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors">
                  Add Your First Product
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {stats.topProducts.map((product, idx) => (
                  <div key={product.id} className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-sm font-bold text-blue-600">
                      {idx + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 text-sm truncate">{product.name}</p>
                      <p className="text-xs text-gray-500">${Number(product.price || 0).toFixed(2)}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-gray-900 text-sm">{product.units_sold || 0}</p>
                      <p className="text-xs text-gray-400">sold</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-8 bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Quick Actions</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link href="/seller/products" className="flex items-center gap-3 p-4 rounded-xl bg-blue-50 hover:bg-blue-100 transition-colors">
              <span className="text-2xl">➕</span>
              <div><p className="font-semibold text-gray-900 text-sm">Add Product</p><p className="text-xs text-gray-500">Create a new listing</p></div>
            </Link>
            <Link href="/seller/orders" className="flex items-center gap-3 p-4 rounded-xl bg-yellow-50 hover:bg-yellow-100 transition-colors">
              <span className="text-2xl">📋</span>
              <div><p className="font-semibold text-gray-900 text-sm">Manage Orders</p><p className="text-xs text-gray-500">Update order status</p></div>
            </Link>
            <Link href="/seller/storefront" className="flex items-center gap-3 p-4 rounded-xl bg-green-50 hover:bg-green-100 transition-colors">
              <span className="text-2xl">🛍️</span>
              <div><p className="font-semibold text-gray-900 text-sm">View Store</p><p className="text-xs text-gray-500">See your products live</p></div>
            </Link>
            <Link href="/dashboard" className="flex items-center gap-3 p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors">
              <span className="text-2xl">👤</span>
              <div><p className="font-semibold text-gray-900 text-sm">My Profile</p><p className="text-xs text-gray-500">Account settings</p></div>
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}
