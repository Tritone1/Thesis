'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AnalyticsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // Admin-only guard
  useEffect(() => {
    if (user && user.role !== 'admin') {
      router.push('/');
    }
  }, [user, router]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch('http://localhost:4000/api/admin/stats', {
          credentials: 'include',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          setStats(data.data);
        }
      } catch (error) {
        console.error('Failed to fetch analytics:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchStats();
    }
  }, [user]);

  if (loading) {
    return <div className="text-center py-10">Loading analytics...</div>;
  }

  if (!stats) {
    return <div className="text-center py-10">Failed to load analytics</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-4xl font-bold text-gray-900">Analytics Dashboard</h1>
          <p className="text-gray-600 text-sm mt-1">Business metrics & insights</p>
        </div>
        <Link 
          href="/admin" 
          className="px-6 py-2 bg-gray-900 hover:bg-gray-800 text-white rounded font-semibold transition-colors"
        >
          Back to Dashboard
        </Link>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Revenue */}
        <div className="bg-gradient-to-br from-green-900/40 to-green-950/40 border border-green-700 p-6 rounded-lg">
          <p className="text-gray-400 text-sm mb-2">💰 Total Revenue</p>
          <p className="text-3xl font-bold text-green-400">
            ${Number(stats.orders?.revenue || 0).toFixed(2)}
          </p>
          <p className="text-xs text-green-500 mt-2">All time revenue</p>
        </div>

        {/* Total Orders */}
        <div className="bg-gradient-to-br from-blue-900/40 to-blue-950/40 border border-blue-700 p-6 rounded-lg">
          <p className="text-gray-400 text-sm mb-2">📦 Total Orders</p>
          <p className="text-3xl font-bold text-blue-400">
            {stats.orders?.total || 0}
          </p>
          <p className="text-xs text-blue-500 mt-2">All orders</p>
        </div>

        {/* Total Products */}
        <div className="bg-gradient-to-br from-purple-900/40 to-purple-950/40 border border-purple-700 p-6 rounded-lg">
          <p className="text-gray-400 text-sm mb-2">🛍️ Total Products</p>
          <p className="text-3xl font-bold text-purple-400">
            {stats.products?.total || 0}
          </p>
          <p className="text-xs text-purple-500 mt-2">{stats.products?.in_stock || 0} in stock</p>
        </div>

        {/* Total Users */}
        <div className="bg-gradient-to-br from-orange-900/40 to-orange-950/40 border border-orange-700 p-6 rounded-lg">
          <p className="text-gray-400 text-sm mb-2">👥 Total Users</p>
          <p className="text-3xl font-bold text-orange-400">
            {stats.users?.total || 0}
          </p>
          <p className="text-xs text-orange-500 mt-2">{stats.users?.customer_count || 0} customers</p>
        </div>
      </div>

      {/* Order Status breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-gray-800 border border-gray-700 p-6 rounded-lg">
          <h3 className="text-lg font-semibold text-gray-300 mb-4">Order Status</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-yellow-400">⏳ Pending</span>
              <span className="font-bold">{stats.orders?.pending_count || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-blue-400">⚙️ Processing</span>
              <span className="font-bold">{stats.orders?.processing_count || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-green-400">✅ Completed</span>
              <span className="font-bold">{stats.orders?.completed_count || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-red-400">❌ Cancelled</span>
              <span className="font-bold">{stats.orders?.cancelled_count || 0}</span>
            </div>
          </div>
        </div>

        {/* User breakdown */}
        <div className="bg-gray-800 border border-gray-700 p-6 rounded-lg">
          <h3 className="text-lg font-semibold text-gray-300 mb-4">User Types</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-purple-400">👮 Admins</span>
              <span className="font-bold">{stats.users?.admin_count || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-orange-400">🛒 Buyers</span>
              <span className="font-bold">{stats.users?.customer_count || 0}</span>
            </div>
            <div className="mt-4 pt-4 border-t border-gray-700">
              <p className="text-gray-400 text-sm">Total Users</p>
              <p className="text-2xl font-bold text-emerald-400">{stats.users?.total || 0}</p>
            </div>
          </div>
        </div>

        {/* Inventory Overview */}
        <div className="bg-gray-800 border border-gray-700 p-6 rounded-lg">
          <h3 className="text-lg font-semibold text-gray-300 mb-4">Inventory</h3>
          <div className="space-y-3">
            <div>
              <p className="text-gray-400 text-sm">Total Products</p>
              <p className="text-2xl font-bold text-blue-400">{stats.products?.total || 0}</p>
            </div>
            <div className="pt-4 border-t border-gray-700">
              <p className="text-gray-400 text-sm">In Stock</p>
              <p className="text-2xl font-bold text-green-400">{stats.products?.in_stock || 0}</p>
            </div>
            <div className="pt-2">
              <p className="text-gray-400 text-sm">Total Stock Quantity</p>
              <p className="text-2xl font-bold text-purple-400">{stats.products?.total_stock || 0}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Top Products */}
      {stats.topProducts && stats.topProducts.length > 0 && (
        <div className="bg-gray-800 border border-gray-700 p-6 rounded-lg">
          <h3 className="text-xl font-semibold text-gray-300 mb-4">🏆 Top Products by Sales</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-700">
                <tr className="text-gray-400">
                  <th className="text-left py-2 px-3">Product</th>
                  <th className="text-right py-2 px-3">Price</th>
                  <th className="text-right py-2 px-3">Units Sold</th>
                  <th className="text-right py-2 px-3">Total Sales</th>
                </tr>
              </thead>
              <tbody>
                {stats.topProducts.map((product, idx) => (
                  <tr key={idx} className="border-b border-gray-700 hover:bg-gray-700/30">
                    <td className="py-3 px-3 font-medium text-gray-300">{product.name}</td>
                    <td className="py-3 px-3 text-right text-gray-400">${Number(product.price).toFixed(2)}</td>
                    <td className="py-3 px-3 text-right text-blue-400">{product.units_sold || 0}</td>
                    <td className="py-3 px-3 text-right text-green-400 font-semibold">
                      ${(Number(product.price) * Number(product.units_sold || 0)).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent Orders */}
      {stats.recentOrders && stats.recentOrders.length > 0 && (
        <div className="bg-gray-800 border border-gray-700 p-6 rounded-lg">
          <h3 className="text-xl font-semibold text-gray-300 mb-4">📋 Recent Orders</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-gray-700">
                <tr className="text-gray-400">
                  <th className="text-left py-2 px-3">Order ID</th>
                  <th className="text-left py-2 px-3">Customer</th>
                  <th className="text-right py-2 px-3">Amount</th>
                  <th className="text-left py-2 px-3">Status</th>
                  <th className="text-left py-2 px-3">Date</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentOrders.map((order, idx) => (
                  <tr key={idx} className="border-b border-gray-700 hover:bg-gray-700/30">
                    <td className="py-3 px-3 font-mono text-xs text-gray-400">{String(order.id).substring(0, 8)}...</td>
                    <td className="py-3 px-3 text-gray-300">{order.email}</td>
                    <td className="py-3 px-3 text-right text-green-400 font-semibold">
                      ${Number(order.total_amount).toFixed(2)}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-1 rounded text-xs font-semibold ${
                        order.status === 'completed' ? 'bg-green-900 text-green-300' :
                        order.status === 'pending' ? 'bg-yellow-900 text-yellow-300' :
                        order.status === 'processing' ? 'bg-blue-900 text-blue-300' :
                        'bg-red-900 text-red-300'
                      }`}>
                        {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-gray-400 text-xs">
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
