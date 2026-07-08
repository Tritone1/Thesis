'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { authAPI, ordersAPI, wishlistAPI } from '../../lib/api';

const STATUS_COLORS = {
  pending: 'bg-yellow-100 text-yellow-700 border border-yellow-200',
  processing: 'bg-blue-100 text-blue-700 border border-blue-200',
  shipped: 'bg-purple-100 text-purple-700 border border-purple-200',
  delivered: 'bg-green-100 text-green-700 border border-green-200',
  cancelled: 'bg-red-100 text-red-700 border border-red-200',
  ready: 'bg-teal-100 text-teal-700 border border-teal-200',
};

export default function DashboardPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('profile');

  // Profile state
  const [profile, setProfile] = useState(null);
  const [profileForm, setProfileForm] = useState({ firstName: '', lastName: '', phone: '' });
  const [profileSaving, setProfileSaving] = useState(false);

  // Orders state
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersPagination, setOrdersPagination] = useState(null);

  // Wishlist state
  const [wishlist, setWishlist] = useState([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, authLoading, router]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchProfile();
      // Fetch orders and wishlist on mount for summary display
      fetchOrders();
      fetchWishlist();
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated && activeTab === 'orders') {
      fetchOrders(ordersPage);
    }
  }, [isAuthenticated, activeTab, ordersPage]);

  useEffect(() => {
    if (isAuthenticated && activeTab === 'wishlist') {
      fetchWishlist();
    }
  }, [isAuthenticated, activeTab]);

  const fetchProfile = async () => {
    try {
      const res = await authAPI.getProfile();
      const u = res.data.user;
      setProfile(u);
      setProfileForm({ firstName: u.firstName, lastName: u.lastName, phone: u.phone || '' });
    } catch (err) {
      console.error('Profile fetch error:', err);
    }
  };

  const fetchOrders = async (page = 1) => {
    setOrdersLoading(true);
    try {
      const res = await ordersAPI.getAll({ page, limit: 10 });
      setOrders(res.data?.orders || []);
      setOrdersPagination(res.data?.pagination || null);
    } catch (err) {
      console.error('Orders fetch error:', err);
      toast.error('Failed to load orders');
    } finally {
      setOrdersLoading(false);
    }
  };

  const fetchWishlist = async () => {
    setWishlistLoading(true);
    try {
      const res = await wishlistAPI.getAll();
      // res returns { success, data: [...], pagination: {...} }
      setWishlist(res.data || []);
    } catch (err) {
      console.error('Wishlist fetch error:', err);
      toast.error('Failed to load wishlist');
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      await authAPI.updateProfile(profileForm);
      toast.success('Profile updated successfully! ✓');
      fetchProfile();
    } catch (err) {
      toast.error('Failed to update profile. Please try again.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleRemoveWishlist = async (productId) => {
    try {
      await wishlistAPI.remove(productId);
      setWishlist((prev) => prev.filter((item) => item.product_id !== productId));
      toast.success('Removed from wishlist');
    } catch (err) {
      toast.error('Failed to remove from wishlist');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500 text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4">

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-1">My Account</h1>
          <p className="text-gray-500">Manage your profile, orders, and wishlist</p>
        </div>

        <div className="grid lg:grid-cols-4 gap-6">

          {/* Sidebar */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 h-fit">
            <div className="flex flex-col items-center text-center mb-6">
              <div className="w-20 h-20 rounded-full bg-blue-100 flex items-center justify-center mb-3 text-3xl">
                👤
              </div>
              <h2 className="font-bold text-lg text-gray-900">
                {profile ? `${profile.firstName} ${profile.lastName}` : user?.first_name}
              </h2>
              <p className="text-sm text-gray-500">{profile?.email || user?.email}</p>
              <span className="mt-2 text-xs font-semibold px-3 py-1 rounded-full bg-blue-50 text-blue-600 capitalize">
                {profile?.role || user?.role}
              </span>
            </div>

            <div className="border-t border-gray-100 my-4" />

            <nav className="space-y-1">
              {[
                { id: 'profile', label: 'Profile', icon: '👤' },
                { id: 'orders', label: 'My Orders', icon: '📦' },
                { id: 'wishlist', label: 'Wishlist', icon: '❤️' },
                { id: 'subscription', label: 'Subscription', icon: '⭐' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors text-left ${
                    activeTab === tab.id
                      ? 'bg-blue-50 text-blue-600'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span>{tab.icon}</span>
                  {tab.label}
                </button>
              ))}

              {(user?.role === 'seller') && (
                <>
                  <div className="border-t border-gray-100 my-2" />
                  <Link
                    href="/seller"
                    className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-green-600 hover:bg-green-50 transition-colors"
                  >
                    <span>🏪</span>
                    Seller Dashboard
                  </Link>
                </>
              )}
            </nav>

            <div className="border-t border-gray-100 my-4" />
            <Link
              href="/orders"
              className="flex items-center gap-2 px-4 py-2 text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              📋 Full Order History
            </Link>
            <Link
              href="/wishlist"
              className="flex items-center gap-2 px-4 py-2 text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              🛍️ Wishlist Page
            </Link>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3 space-y-6">

            {/* ── Profile Tab ── */}
            {activeTab === 'profile' && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-6">Personal Information</h2>
                <form onSubmit={handleProfileSave} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
                      <input
                        type="text"
                        value={profileForm.firstName}
                        onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })}
                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                      <input
                        type="text"
                        value={profileForm.lastName}
                        onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })}
                        className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      value={profile?.email || ''}
                      disabled
                      className="w-full px-4 py-2.5 border border-gray-100 rounded-xl bg-gray-50 text-gray-400 cursor-not-allowed"
                    />
                    <p className="text-xs text-gray-400 mt-1">Email cannot be changed</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      placeholder="+1 (555) 123-4567"
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Account Role</label>
                    <input
                      type="text"
                      value={profile?.role ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1) : ''}
                      disabled
                      className="w-full px-4 py-2.5 border border-gray-100 rounded-xl bg-gray-50 text-gray-400 cursor-not-allowed capitalize"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors disabled:opacity-50"
                  >
                    {profileSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>

                {/* Account Stats */}
                <div className="mt-8 border-t border-gray-100 pt-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Account Summary</h3>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center p-4 rounded-xl bg-blue-50">
                      <p className="text-2xl font-bold text-blue-600">{orders.length ?? '—'}</p>
                      <p className="text-xs text-gray-500 mt-1">Orders</p>
                    </div>
                    <div className="text-center p-4 rounded-xl bg-pink-50">
                      <p className="text-2xl font-bold text-pink-600">{wishlist.length ?? '—'}</p>
                      <p className="text-xs text-gray-500 mt-1">Wishlist</p>
                    </div>
                    <div className="text-center p-4 rounded-xl bg-green-50">
                      <p className="text-xs text-green-700 font-semibold mt-2">
                        {profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—'}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">Joined</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ── Orders Tab ── */}
            {activeTab === 'orders' && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold text-gray-900">My Orders</h2>
                  <Link href="/orders" className="text-sm text-blue-600 hover:underline">
                    View All →
                  </Link>
                </div>

                {ordersLoading ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-24 bg-gray-100 rounded-2xl animate-pulse" />
                    ))}
                  </div>
                ) : orders.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
                    <div className="text-5xl mb-4">📦</div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">No orders yet</h3>
                    <p className="text-gray-500 mb-4">Start shopping to see your orders here</p>
                    <Link
                      href="/products"
                      className="inline-flex px-6 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors"
                    >
                      Browse Products
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {orders.map((order) => (
                      <div
                        key={order.id}
                        className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4 mb-3">
                          <div>
                            <p className="font-bold text-gray-900 text-lg">{order.order_number}</p>
                            <p className="text-sm text-gray-500">
                              {new Date(order.created_at).toLocaleDateString('en-US', {
                                year: 'numeric', month: 'long', day: 'numeric'
                              })}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span
                              className={`text-xs px-3 py-1 rounded-full capitalize font-medium ${
                                STATUS_COLORS[order.status] || 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {order.status}
                            </span>
                            <span className="font-bold text-gray-900">
                              ${Number(order.total_amount).toFixed(2)}
                            </span>
                          </div>
                        </div>

                        {order.items && order.items.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-gray-100">
                            <p className="text-sm text-gray-500 mb-2">
                              {order.items.length} item{order.items.length > 1 ? 's' : ''}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {order.items.map((item, idx) => (
                                <span
                                  key={idx}
                                  className="text-xs bg-gray-50 border border-gray-200 text-gray-600 px-3 py-1 rounded-full"
                                >
                                  {item.product_name} × {item.quantity}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                          <div className="text-sm text-gray-500">
                            Payment: <span className={`font-medium capitalize ${
                              order.payment_status === 'paid' ? 'text-green-600' : 'text-orange-500'
                            }`}>{order.payment_status}</span>
                          </div>
                          <Link
                            href={`/orders`}
                            className="text-sm text-blue-600 hover:underline font-medium"
                          >
                            View Details →
                          </Link>
                        </div>
                      </div>
                    ))}

                    {/* Pagination */}
                    {ordersPagination && ordersPagination.totalPages > 1 && (
                      <div className="flex justify-center gap-2 pt-4">
                        <button
                          onClick={() => setOrdersPage((p) => Math.max(1, p - 1))}
                          disabled={ordersPage === 1}
                          className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition"
                        >
                          Previous
                        </button>
                        <span className="px-4 py-2 text-sm text-gray-600">
                          Page {ordersPage} of {ordersPagination.totalPages}
                        </span>
                        <button
                          onClick={() => setOrdersPage((p) => p + 1)}
                          disabled={ordersPage >= ordersPagination.totalPages}
                          className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ── Wishlist Tab ── */}
            {activeTab === 'wishlist' && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold text-gray-900">My Wishlist</h2>
                  <Link href="/wishlist" className="text-sm text-blue-600 hover:underline">
                    View Full Wishlist →
                  </Link>
                </div>

                {wishlistLoading ? (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-48 bg-gray-100 rounded-2xl animate-pulse" />
                    ))}
                  </div>
                ) : wishlist.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
                    <div className="text-5xl mb-4">❤️</div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Your wishlist is empty</h3>
                    <p className="text-gray-500 mb-4">Save products you love to buy them later</p>
                    <Link
                      href="/products"
                      className="inline-flex px-6 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors"
                    >
                      Discover Products
                    </Link>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {wishlist.map((item) => (
                      <div
                        key={item.product_id}
                        className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
                      >
                        <div className="aspect-square rounded-xl bg-gray-100 flex items-center justify-center text-4xl mb-3 overflow-hidden">
                          {item.image_url ? (
                            <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            '🛍️'
                          )}
                        </div>
                        <h3 className="font-semibold text-gray-900 text-sm mb-1 truncate">{item.name}</h3>
                        <p className="text-blue-600 font-bold text-lg mb-3">${Number(item.price).toFixed(2)}</p>
                        <div className="flex gap-2">
                          <Link
                            href={`/products/${item.product_id}`}
                            className="flex-1 text-center py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition-colors"
                          >
                            View
                          </Link>
                          <button
                            onClick={() => handleRemoveWishlist(item.product_id)}
                            className="px-3 py-2 border border-red-200 text-red-500 hover:bg-red-50 rounded-xl text-sm transition-colors"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          </div>

            {/* ── Subscription Tab ── */}
            {activeTab === 'subscription' && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-2">My Subscription</h2>
                <p className="text-gray-500 text-sm mb-6">Manage your premium membership and billing.</p>

                {/* Upsell banner */}
                <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 p-6 text-white mb-6">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <p className="font-bold text-lg mb-1">⭐ Go Premium</p>
                      <p className="text-indigo-100 text-sm">Free shipping, member discounts, early sale access and priority support.</p>
                    </div>
                    <Link
                      href="/subscriptions"
                      className="flex-shrink-0 bg-white text-indigo-600 font-bold px-6 py-2.5 rounded-xl hover:bg-indigo-50 transition-colors text-sm"
                    >
                      View Plans →
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-indigo-50 text-center">
                    <p className="text-2xl mb-1">🚚</p>
                    <p className="font-semibold text-gray-900 text-sm">Free Shipping</p>
                    <p className="text-xs text-gray-500 mt-1">On every order</p>
                  </div>
                  <div className="p-4 rounded-xl bg-purple-50 text-center">
                    <p className="text-2xl mb-1">🏷️</p>
                    <p className="font-semibold text-gray-900 text-sm">Member Discounts</p>
                    <p className="text-xs text-gray-500 mt-1">Exclusive deals</p>
                  </div>
                  <div className="p-4 rounded-xl bg-pink-50 text-center">
                    <p className="text-2xl mb-1">🎯</p>
                    <p className="font-semibold text-gray-900 text-sm">Early Access</p>
                    <p className="text-xs text-gray-500 mt-1">Sales & new arrivals</p>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    
  );
}
