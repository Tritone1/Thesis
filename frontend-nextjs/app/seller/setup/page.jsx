'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { storeAPI } from '@/lib/api';

export default function SellerSetupPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();

  const [form, setForm] = useState({
    storeName: '',
    description: '',
    city: '',
    country: '',
    phone: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) { router.push('/login'); return; }
    if (user?.role !== 'seller' && user?.role !== 'admin') { router.push('/'); return; }

    // If they already have a store, send them to the dashboard
    storeAPI.getMyProfile()
      .then(() => router.replace('/seller'))
      .catch(() => {}); // 404 = no profile yet, stay on this page
  }, [isAuthenticated, authLoading, user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.storeName.trim()) { setError('Store name is required'); return; }
    setError('');
    setSaving(true);
    try {
      const slug = form.storeName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      await storeAPI.create({
        storeName: form.storeName.trim(),
        storeSlug: slug,
        description: form.description.trim() || null,
        city: form.city.trim() || null,
        country: form.country.trim() || null,
        phone: form.phone.trim() || null,
      });
      router.replace('/seller');
    } catch (err) {
      // If already exists just continue
      if (err.message?.toLowerCase().includes('already exists')) {
        router.replace('/seller');
        return;
      }
      setError(err.message || 'Failed to create store. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 text-3xl">
            🏪
          </div>
          <h1 className="text-3xl font-extrabold text-white">Set Up Your Store</h1>
          <p className="text-gray-400 mt-2">One last step before you start selling!</p>
        </div>

        {/* Card */}
        <div className="bg-gray-800 rounded-2xl border border-gray-700 p-8">
          {error && (
            <div className="mb-5 p-3 bg-red-900/40 border border-red-700 rounded-xl text-red-400 text-sm">
              ❌ {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">
                Store Name <span className="text-red-400">*</span>
              </label>
              <input
                required
                value={form.storeName}
                onChange={e => setForm(f => ({ ...f, storeName: e.target.value }))}
                placeholder="e.g. Kanan's Electronics"
                className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">
                Store Description
              </label>
              <textarea
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                rows={3}
                placeholder="Tell customers what you sell..."
                className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-1">City</label>
                <input
                  value={form.city}
                  onChange={e => setForm(f => ({ ...f, city: e.target.value }))}
                  placeholder="Budapest"
                  className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-1">Country</label>
                <input
                  value={form.country}
                  onChange={e => setForm(f => ({ ...f, country: e.target.value }))}
                  placeholder="Hungary"
                  className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                placeholder="+36 20 123 4567"
                className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition text-lg mt-2"
            >
              {saving ? 'Creating your store...' : '🚀 Create Store & Enter Dashboard'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
