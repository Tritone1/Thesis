'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { storeAPI, sellerAPI, productsAPI } from '@/lib/api';

const EMPTY_PROFILE = {
  storeName: '',
  description: '',
  phone: '',
  address: '',
  city: '',
  country: '',
  logoUrl: '',
  bannerUrl: '',
};

export default function SellerStorefrontPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();

  const [profile, setProfile] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('preview'); // 'preview' | 'edit'
  const [form, setForm] = useState(EMPTY_PROFILE);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [isNew, setIsNew] = useState(false);

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) { router.push('/login'); return; }
      if (user?.role !== 'seller' && user?.role !== 'admin') { router.push('/dashboard'); return; }
      fetchData();
    }
  }, [isAuthenticated, authLoading, user]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Load profile
      const profileRes = await storeAPI.getMyProfile().catch(() => null);
      if (profileRes?.data) {
        const p = profileRes.data;
        setProfile(p);
        setForm({
          storeName: p.store_name || '',
          description: p.description || '',
          phone: p.phone || '',
          address: p.address || '',
          city: p.city || '',
          country: p.country || '',
          logoUrl: p.logo_url || '',
          bannerUrl: p.banner_url || '',
        });
        setIsNew(false);
      } else {
        setIsNew(true);
        setActiveTab('edit');
      }

      // Load products
      const prodRes = await sellerAPI.getProducts({ limit: 50 });
      setProducts(prodRes.data?.products || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg('');
    try {
      const payload = {
        storeName: form.storeName,
        description: form.description,
        phone: form.phone,
        address: form.address,
        city: form.city,
        country: form.country,
        logoUrl: form.logoUrl,
        bannerUrl: form.bannerUrl,
        storeSlug: form.storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      };

      if (isNew) {
        try {
          await storeAPI.create(payload);
        } catch (createErr) {
          // If profile already exists (created on a previous attempt), fall through to update
          if (createErr.message?.toLowerCase().includes('already exists')) {
            await storeAPI.update(payload);
          } else {
            throw createErr;
          }
        }
        setIsNew(false);
      } else {
        await storeAPI.update(payload);
      }

      setSaveMsg('✅ Store profile saved!');
      await fetchData();
      setTimeout(() => { setSaveMsg(''); setActiveTab('preview'); }, 1500);
    } catch (err) {
      setSaveMsg('❌ ' + (err.message || 'Failed to save'));
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto mb-3" />
          <p className="text-gray-400">Loading storefront...</p>
        </div>
      </div>
    );
  }

  const displayName = profile?.store_name || `${user?.first_name}'s Store`;
  const bannerBg = profile?.banner_url
    ? `url(${profile.banner_url})`
    : 'linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%)';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">My Storefront</h1>
          <p className="text-gray-400 text-sm mt-1">Manage how customers see your store</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('preview')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              activeTab === 'preview'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            👁 Preview
          </button>
          <button
            onClick={() => setActiveTab('edit')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              activeTab === 'edit'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            ✏️ Edit Store Info
          </button>
        </div>
      </div>

      {/* ─── EDIT TAB ─────────────────────────────────────────── */}
      {activeTab === 'edit' && (
        <div className="bg-gray-800 rounded-2xl shadow-sm p-8 max-w-2xl border border-gray-700">
          {isNew && (
            <div className="mb-6 p-4 bg-blue-900/40 border border-blue-700 rounded-xl text-blue-300 text-sm">
              👋 You don't have a store profile yet. Fill in the details below to create one!
            </div>
          )}
          <h2 className="text-xl font-bold text-white mb-6">Store Information</h2>
          <form onSubmit={handleSave} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">Store Name *</label>
              <input
                required
                value={form.storeName}
                onChange={e => setForm(f => ({ ...f, storeName: e.target.value }))}
                placeholder="e.g. Kanan's Electronics"
                className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">Store Description</label>
              <textarea
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                rows={4}
                placeholder="Tell customers about your store, what you sell, and why they should buy from you..."
                className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-1">City</label>
                <input
                  value={form.city}
                  onChange={e => setForm(f => ({ ...f, city: e.target.value }))}
                  placeholder="Berlin"
                  className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-300 mb-1">Country</label>
                <input
                  value={form.country}
                  onChange={e => setForm(f => ({ ...f, country: e.target.value }))}
                  placeholder="Germany"
                  className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                placeholder="+49 123 456 789"
                className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">Logo URL</label>
              <input
                value={form.logoUrl}
                onChange={e => setForm(f => ({ ...f, logoUrl: e.target.value }))}
                placeholder="https://example.com/logo.png"
                className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">Paste a direct image URL for your store logo</p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-300 mb-1">Banner URL</label>
              <input
                value={form.bannerUrl}
                onChange={e => setForm(f => ({ ...f, bannerUrl: e.target.value }))}
                placeholder="https://example.com/banner.jpg"
                className="w-full bg-gray-700 border border-gray-600 rounded-xl px-4 py-3 text-white text-sm placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">Wide image shown at the top of your store (recommended: 1200×300)</p>
            </div>

            {saveMsg && (
              <div className={`p-3 rounded-xl text-sm font-medium ${saveMsg.startsWith('✅') ? 'bg-green-900/40 text-green-400 border border-green-700' : 'bg-red-900/40 text-red-400 border border-red-700'}`}>
                {saveMsg}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition"
              >
                {saving ? 'Saving...' : isNew ? '🚀 Create Store' : '💾 Save Changes'}
              </button>
              {!isNew && (
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className="px-6 py-3 border border-gray-600 rounded-xl text-gray-300 hover:bg-gray-700 font-semibold transition"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* ─── PREVIEW TAB ──────────────────────────────────────── */}
      {activeTab === 'preview' && (
        <div className="rounded-2xl overflow-hidden shadow-lg bg-gray-800 border border-gray-700">
          {/* Banner */}
          <div
            className="h-48 w-full bg-cover bg-center flex items-end"
            style={{ background: bannerBg }}
          >
            <div className="w-full bg-gradient-to-t from-black/70 to-transparent p-6 flex items-end gap-5">
              {/* Logo */}
              <div className="w-20 h-20 rounded-2xl border-4 border-white overflow-hidden bg-white flex items-center justify-center shadow-lg flex-shrink-0">
                {profile?.logo_url
                  ? <img src={profile.logo_url} alt="logo" className="w-full h-full object-cover" />
                  : <span className="text-3xl">🏪</span>
                }
              </div>
              <div className="pb-1">
                <h2 className="text-white text-2xl font-extrabold drop-shadow">{displayName}</h2>
                {(profile?.city || profile?.country) && (
                  <p className="text-white/80 text-sm">
                    📍 {[profile.city, profile.country].filter(Boolean).join(', ')}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="p-6">
            {isNew ? (
              <div className="text-center py-12">
                <p className="text-5xl mb-4">🏪</p>
                <p className="text-white font-bold text-lg mb-2">Your store isn't set up yet</p>
                <p className="text-gray-400 text-sm mb-6">Fill in your store info to create a public storefront that customers can browse.</p>
                <button
                  onClick={() => setActiveTab('edit')}
                  className="px-6 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition"
                >
                  ✏️ Set Up Store
                </button>
              </div>
            ) : (
              <>
                {/* Stats row */}
                <div className="flex flex-wrap gap-6 mb-6 pb-6 border-b border-gray-700">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-white">{products.length}</p>
                    <p className="text-xs text-gray-400 mt-0.5">Products</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-white">{profile?.total_sales || 0}</p>
                    <p className="text-xs text-gray-400 mt-0.5">Sales</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-yellow-400">
                      {profile?.rating > 0 ? `${Number(profile.rating).toFixed(1)} ⭐` : '—'}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">Rating</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-white">
                      {profile?.created_at
                        ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
                        : '—'}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">Member since</p>
                  </div>
                  {profile?.is_verified && (
                    <div className="flex items-center gap-1 px-3 py-1 bg-blue-900/50 border border-blue-700 rounded-full h-fit self-center">
                      <span className="text-blue-400 text-sm">✓ Verified Seller</span>
                    </div>
                  )}
                </div>

                {/* Description */}
                {profile?.description && (
                  <p className="text-gray-300 text-sm leading-relaxed mb-6">{profile.description}</p>
                )}

                {/* Contact */}
                {profile?.phone && (
                  <p className="text-gray-400 text-sm mb-6">📞 {profile.phone}</p>
                )}

                {/* Products grid */}
                <h3 className="text-lg font-bold text-white mb-4">
                  Products ({products.length})
                </h3>

                {products.length === 0 ? (
                  <div className="text-center py-16 text-gray-500">
                    <p className="text-5xl mb-3">📦</p>
                    <p className="font-semibold">No products yet</p>
                    <Link href="/seller/products" className="inline-block mt-4 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition">
                      + Add Your First Product
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {products.map(product => (
                      <Link
                        key={product.id}
                        href={`/products/${product.id}`}
                        className="group bg-gray-700 border border-gray-600 rounded-xl overflow-hidden hover:border-blue-500 transition"
                      >
                        <div className="aspect-square bg-gray-600 flex items-center justify-center overflow-hidden">
                          {product.primary_image
                            ? <img src={product.primary_image} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                            : <span className="text-4xl text-gray-400">📦</span>
                          }
                        </div>
                        <div className="p-3">
                          <p className="text-sm font-semibold text-white truncate">{product.name}</p>
                          <div className="flex items-center gap-2 mt-1">
                            {product.sale_price ? (
                              <>
                                <span className="text-blue-400 font-bold text-sm">${Number(product.sale_price).toFixed(2)}</span>
                                <span className="text-gray-500 line-through text-xs">${Number(product.price).toFixed(2)}</span>
                              </>
                            ) : (
                              <span className="text-blue-400 font-bold text-sm">${Number(product.price).toFixed(2)}</span>
                            )}
                          </div>
                          <p className={`text-xs mt-1 font-medium ${product.in_stock ? 'text-green-400' : 'text-red-400'}`}>
                            {product.in_stock ? `${product.stock_quantity} in stock` : 'Out of stock'}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
