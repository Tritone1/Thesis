'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useState } from 'react';

export default function Navbar() {
    const { user, logout, isAuthenticated } = useAuth();
    const { itemCount } = useCart();
    const router = useRouter();
    const [menuOpen, setMenuOpen] = useState(false);
    const [userMenuOpen, setUserMenuOpen] = useState(false);

    const handleLogout = () => {
        logout();
        router.push('/');
        setUserMenuOpen(false);
    };

    return (
        <nav className="sticky top-0 z-50 bg-white shadow-md border-b border-gray-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    <Link href="/" className="text-gray-900 font-bold text-2xl hover:text-blue-600 transition-colors">
                        E-Shop
                    </Link>

                    <div className="hidden md:flex items-center gap-8">
                        <Link href="/" className="text-gray-700 hover:text-gray-900 transition-colors text-sm font-medium">Home</Link>
                        <Link href="/products" className="text-gray-700 hover:text-gray-900 transition-colors text-sm font-medium">Products</Link>
                        <Link href="/search" className="text-gray-700 hover:text-gray-900 transition-colors text-sm font-medium">Search</Link>
                        <Link href="/track" className="text-gray-700 hover:text-gray-900 transition-colors text-sm font-medium">Track Orders</Link>
                        <Link href="/wishlist" className="text-gray-700 hover:text-gray-900 transition-colors text-sm font-medium">Wishlist</Link>
                        <Link href="/ai-chat" className="text-gray-700 hover:text-gray-900 transition-colors text-sm font-medium">AI Assistant</Link>
                    </div>

                    <div className="flex items-center gap-6">
                        <Link href="/cart" className="relative flex items-center text-gray-700 hover:text-gray-900 transition-colors font-semibold text-sm">
                            Cart
                            {itemCount > 0 && (
                                <span className="ml-2 bg-red-600 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
                                    {itemCount > 9 ? '9+' : itemCount}
                                </span>
                            )}
                        </Link>

                        <div className="relative">
                            <button
                                onClick={() => setUserMenuOpen(!userMenuOpen)}
                                className="flex items-center gap-2 text-gray-700 hover:text-gray-900 transition-colors text-sm font-medium"
                            >
                                {isAuthenticated ? user?.first_name : 'Account'}
                                <span className="text-xs">▼</span>
                            </button>

                            {userMenuOpen && (
                                <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50">
                                    {isAuthenticated ? (
                                        <>
                                            <div className="px-4 py-3 border-b border-gray-200">
                                                <p className="text-sm font-bold text-gray-900">{user?.first_name} {user?.last_name}</p>
                                                <p className="text-xs text-gray-600">{user?.email}</p>
                                                <p className="text-xs text-gray-700 font-semibold capitalize mt-1">{user?.role}</p>
                                            </div>
                                            {user?.role === 'seller' && (
                                                <Link href="/seller" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2 text-sm text-blue-700 hover:bg-blue-50 font-semibold">Seller Dashboard</Link>
                                            )}
                                            {user?.role === 'admin' && (
                                                <Link href="/admin" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2 text-sm text-blue-700 hover:bg-blue-50 font-semibold">Admin Dashboard</Link>
                                            )}
                                            <Link href="/dashboard" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">My Account</Link>
                                            <Link href="/orders" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">My Orders</Link>
                                            <Link href="/subscriptions" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">Manage Subscriptions</Link>
                                            <button onClick={handleLogout} className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 font-medium">Logout</button>
                                        </>
                                    ) : (
                                        <>
                                            <Link href="/login" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">Login</Link>
                                            <Link href="/register" onClick={() => setUserMenuOpen(false)} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100">Register</Link>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>

                        <button onClick={() => setMenuOpen(!menuOpen)} className="md:hidden text-gray-700 hover:text-gray-900 font-bold text-lg">☰</button>
                    </div>
                </div>

                {menuOpen && (
                    <div className="md:hidden border-t border-gray-200 py-3 flex flex-col gap-2 bg-gray-50">
                        <Link href="/" onClick={() => setMenuOpen(false)} className="text-gray-700 hover:text-gray-900 py-2 px-4 font-medium">Home</Link>
                        <Link href="/products" onClick={() => setMenuOpen(false)} className="text-gray-700 hover:text-gray-900 py-2 px-4 font-medium">Products</Link>
                        <Link href="/search" onClick={() => setMenuOpen(false)} className="text-gray-700 hover:text-gray-900 py-2 px-4 font-medium">Search</Link>
                        <Link href="/track" onClick={() => setMenuOpen(false)} className="text-gray-700 hover:text-gray-900 py-2 px-4 font-medium">Track Orders</Link>
                        <Link href="/wishlist" onClick={() => setMenuOpen(false)} className="text-gray-700 hover:text-gray-900 py-2 px-4 font-medium">Wishlist</Link>
                        <Link href="/ai-chat" onClick={() => setMenuOpen(false)} className="text-gray-700 hover:text-gray-900 py-2 px-4 font-medium">AI Assistant</Link>
                        <Link href="/dashboard" onClick={() => setMenuOpen(false)} className="text-gray-700 hover:text-gray-900 py-2 px-4 font-medium">My Account</Link>
                        <Link href="/cart" onClick={() => setMenuOpen(false)} className="text-gray-700 hover:text-gray-900 py-2 px-4 font-medium">Cart ({itemCount})</Link>
                    </div>
                )}
            </div>
        </nav>
    );
}
