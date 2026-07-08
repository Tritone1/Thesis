'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { storeAPI } from '@/lib/api';

export default function SellerLayout({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  useEffect(() => {
    if (!user) return;
    if (user.role !== 'seller' && user.role !== 'admin') { router.push('/'); return; }
    // Skip check if already on setup page
    if (pathname === '/seller/setup') return;
    // Check if seller has a store profile; if not, redirect to setup
    storeAPI.getMyProfile()
      .catch(() => router.replace('/seller/setup'));
  }, [user, router, pathname]);

  if (!user || (user.role !== 'seller' && user.role !== 'admin')) {
    return null;
  }

  // Setup page renders its own full-screen layout
  if (pathname === '/seller/setup') {
    return <>{children}</>;
  }

  return (
    <div className="flex h-screen bg-gray-900 text-gray-100">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-gray-800 transition-all duration-300`}>
        <div className="p-4 border-b border-gray-700">
          <Link href="/seller" className="flex items-center gap-2">
            <div className="w-10 h-10 bg-green-600 rounded-lg flex items-center justify-center font-bold">
              S
            </div>
            {sidebarOpen && <span className="font-bold text-lg">Seller</span>}
          </Link>
        </div>

        <nav className="mt-4">
          <ul className="space-y-2 px-2">
            <li>
              <Link
                href="/seller"
                className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                <span className="text-xl">📊</span>
                {sidebarOpen && <span>Dashboard</span>}
              </Link>
            </li>
            <li>
              <Link
                href="/seller/orders"
                className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                <span className="text-xl">📦</span>
                {sidebarOpen && <span>Orders</span>}
              </Link>
            </li>
            <li>
              <Link
                href="/seller/products"
                className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                <span className="text-xl">🛍️</span>
                {sidebarOpen && <span>My Products</span>}
              </Link>
            </li>
            <li>
              <Link
                href="/seller/storefront"
                className="flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                <span className="text-xl">🏪</span>
                {sidebarOpen && <span>My Storefront</span>}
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
            <span className="text-sm text-gray-400">{user?.email}</span>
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
