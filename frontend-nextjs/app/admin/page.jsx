'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function AdminDashboard() {
  const { user } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  // Admin-only guard - redirect sellers and non-admins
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
        console.error('Failed to fetch stats:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchStats();
    }
  }, [user]);

  if (loading) {
    return <div className="text-center py-10">Loading dashboard...</div>;
  }

  if (!stats) {
    return <div className="text-center py-10">Failed to load dashboard</div>;
  }

  return (
    <div className="space-y-6">
      {/* Admin Header */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Admin Dashboard</h2>
          <p className="text-gray-400 text-sm mt-1">Only administrators can access this area</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-300">Logged in as: <span className="font-bold text-white">{user?.email}</span></p>
          <p className="text-xs text-gray-400 mt-1">Role: <span className="font-semibold text-gray-300 uppercase">Admin</span></p>
        </div>
      </div>

      <h1 className="text-3xl font-bold">Dashboard</h1>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <Link href="/admin/coupons" className="bg-purple-900/40 border border-purple-700 hover:border-purple-500 rounded-lg p-4 transition-colors">
          <div className="text-3xl mb-2">🎟️</div>
          <h3 className="font-semibold text-purple-300">Manage Coupons</h3>
          <p className="text-xs text-purple-400">Create & manage discount codes</p>
        </Link>
        <Link href="/products" className="bg-blue-900/40 border border-blue-700 hover:border-blue-500 rounded-lg p-4 transition-colors">
          <div className="text-3xl mb-2">📦</div>
          <h3 className="font-semibold text-blue-300">Products</h3>
          <p className="text-xs text-blue-400">View & manage products</p>
        </Link>
        <Link href="/admin/orders" className="bg-green-900/40 border border-green-700 hover:border-green-500 rounded-lg p-4 transition-colors">
          <div className="text-3xl mb-2">📋</div>
          <h3 className="font-semibold text-green-300">Orders</h3>
          <p className="text-xs text-green-400">Manage customer orders</p>
        </Link>
        <Link href="/admin/analytics" className="bg-orange-900/40 border border-orange-700 hover:border-orange-500 rounded-lg p-4 transition-colors">
          <div className="text-3xl mb-2">📊</div>
          <h3 className="font-semibold text-orange-300">Analytics</h3>
          <p className="text-xs text-orange-400">View account analytics</p>
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Revenue */}
        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
          <p className="text-gray-400 text-sm mb-2">Total Revenue</p>
          <p className="text-3xl font-bold text-green-400">
            ${Number(stats.orders?.revenue || 0).toFixed(2)}
          </p>
          <p className="text-gray-500 text-xs mt-2">{stats.orders?.total || 0} orders</p>
        </div>

        {/* Total Products */}
        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
          <p className="text-gray-400 text-sm mb-2">Total Products</p>
          <p className="text-3xl font-bold text-blue-400">{stats.products?.total || 0}</p>
          <p className="text-gray-500 text-xs mt-2">
            {stats.products?.in_stock || 0} in stock
          </p>
        </div>

        {/* Total Users */}
        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
          <p className="text-gray-400 text-sm mb-2">Total Users</p>
          <p className="text-3xl font-bold text-purple-400">{stats.users?.total || 0}</p>
          <p className="text-gray-500 text-xs mt-2">
            {stats.users?.customer_count || 0} customers
          </p>
        </div>

        {/* Pending Orders */}
        <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
          <p className="text-gray-400 text-sm mb-2">Pending Orders</p>
          <p className="text-3xl font-bold text-orange-400">
            {stats.orders?.pending_count || 0}
          </p>
          <p className="text-gray-500 text-xs mt-2">Needs attention</p>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Recent Orders</h2>
          <Link href="/admin/orders" className="text-blue-400 hover:text-blue-300">
            View all →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left py-3 px-4 text-gray-400">Order ID</th>
                <th className="text-left py-3 px-4 text-gray-400">Customer</th>
                <th className="text-left py-3 px-4 text-gray-400">Amount</th>
                <th className="text-left py-3 px-4 text-gray-400">Status</th>
                <th className="text-left py-3 px-4 text-gray-400">Date</th>
              </tr>
            </thead>
            <tbody>
              {stats.recentOrders?.map((order) => (
                <tr key={order.id} className="border-b border-gray-700 hover:bg-gray-700">
                  <td className="py-3 px-4">
                    <Link href={`/admin/orders/${order.id}`} className="text-blue-400 hover:underline">
                      {order.id.substring(0, 8)}...
                    </Link>
                  </td>
                  <td className="py-3 px-4">{order.email}</td>
                  <td className="py-3 px-4 font-semibold">${Number(order.total_amount).toFixed(2)}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-3 py-1 rounded text-xs font-semibold ${
                        order.status === 'completed'
                          ? 'bg-green-900 text-green-300'
                          : order.status === 'pending'
                          ? 'bg-yellow-900 text-yellow-300'
                          : order.status === 'cancelled'
                          ? 'bg-red-900 text-red-300'
                          : 'bg-blue-900 text-blue-300'
                      }`}
                    >
                      {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-gray-400">
                    {new Date(order.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top Products */}
      <div className="bg-gray-800 rounded-lg border border-gray-700 p-6">
        <h2 className="text-xl font-bold mb-4">Top Products</h2>

        <div className="space-y-2">
          {stats.topProducts?.map((product) => (
            <div
              key={product.id}
              className="flex items-center justify-between p-3 bg-gray-700 rounded"
            >
              <div>
                <p className="font-semibold">{product.name}</p>
                <p className="text-sm text-gray-400">${Number(product.price).toFixed(2)}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-green-400">{product.units_sold} sold</p>
                <p className="text-sm text-gray-400">{product.sales_count} orders</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
