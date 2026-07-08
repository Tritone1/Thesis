'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function AdminLayout({ children }) {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (user && user.role !== 'admin') {
      router.push('/');
    }
  }, [user, router]);

  if (!user || user.role !== 'admin') {
    return null;
  }

  return (
    <div className="flex h-screen bg-gray-900 text-gray-100">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-gray-800 transition-all duration-300`}>
        <div className="p-4 border-b border-gray-700">
          <Link href="/admin" className="flex items-center gap-2">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center font-bold">
              A
            </div>
            {sidebarOpen && <span className="font-bold text-lg">Admin</span>}
          </Link>
        </div>

        <nav className="mt-4">
          <ul className="space-y-2 px-2">
            <li>
              <Link
                href="/admin"
                className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                <span className="text-xl">📊</span>
                {sidebarOpen && <span>Dashboard</span>}
              </Link>
            </li>
            <li>
              <Link
                href="/admin/orders"
                className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                <span className="text-xl">📦</span>
                {sidebarOpen && <span>Orders</span>}
              </Link>
            </li>
            <li>
              <Link
                href="/admin/products"
                className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                <span className="text-xl">🛍️</span>
                {sidebarOpen && <span>Products</span>}
              </Link>
            </li>
            <li>
              <Link
                href="/admin/users"
                className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                <span className="text-xl">👥</span>
                {sidebarOpen && <span>Users</span>}
              </Link>
            </li>
            <li>
              <Link
                href="/admin/sellers"
                className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                <span className="text-xl">🏪</span>
                {sidebarOpen && <span>Sellers</span>}
              </Link>
            </li>
            <li>
              <Link
                href="/admin/gift-cards"
                className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                <span className="text-xl">🎁</span>
                {sidebarOpen && <span>Gift Cards</span>}
              </Link>
            </li>
            <li>
              <Link
                href="/admin/subscriptions"
                className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                <span className="text-xl">⭐</span>
                {sidebarOpen && <span>Subscriptions</span>}
              </Link>
            </li>
          </ul>
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-gray-800 border-b border-gray-700 px-6 py-4 flex justify-between items-center">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-2xl hover:bg-gray-700 p-2 rounded"
          >
            ☰
          </button>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-sm text-gray-300 font-semibold">🔒 Admin</p>
              <p className="text-xs text-gray-500">{user?.email}</p>
            </div>
            <button
              onClick={() => {
                logout();
                router.push('/');
              }}
              className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded text-sm transition"
            >
              Logout
            </button>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-auto bg-gray-900 p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
