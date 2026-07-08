'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';

export default function CouponsAdminPage() {
    const { user, isAuthenticated, loading: authLoading } = useAuth();
    const router = useRouter();
    const [coupons, setCoupons] = useState([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [formData, setFormData] = useState({
        code: '',
        couponType: 'percentage',
        discountValue: '',
        usageLimit: '',
        expiresAt: '',
        status: 'active'
    });
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!authLoading && (!isAuthenticated || user?.role !== 'admin')) {
            router.push('/login');
        }
    }, [isAuthenticated, authLoading, user, router]);

    useEffect(() => {
        if (!isAuthenticated || user?.role !== 'admin') return;
        fetchCoupons();
    }, [isAuthenticated, page, user]);

    const fetchCoupons = async () => {
        setLoading(true);
        try {
            const response = await fetch(`/api/coupons?page=${page}&limit=10`);
            const data = await response.json();
            setCoupons(data.data?.coupons || data.data || []);
        } catch (err) {
            alert('Failed to load coupons: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.code || !formData.discountValue) {
            alert('Please fill in all required fields');
            return;
        }

        setSubmitting(true);
        try {
            const method = editingId ? 'PUT' : 'POST';
            const url = editingId ? `/api/coupons/${editingId}` : '/api/coupons';

            // Build payload with correct field names
            const payload = {
                code: formData.code.trim().toUpperCase(),
                type: formData.couponType,  // Changed from coupon_type
                amount: parseFloat(formData.discountValue)  // Changed from discount_value
            };

            // Add optional fields if they have values
            if (formData.usageLimit && parseInt(formData.usageLimit) > 0) {
                payload.usageLimit = parseInt(formData.usageLimit);  // Changed from usage_limit (camelCase)
            }
            if (formData.expiresAt) {
                payload.expiresAt = formData.expiresAt;  // Changed from expires_at (camelCase)
            }

            const response = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (data.success) {
                alert(editingId ? 'Coupon updated successfully' : 'Coupon created successfully');
                setShowForm(false);
                setEditingId(null);
                setFormData({
                    code: '',
                    couponType: 'percentage',
                    discountValue: '',
                    usageLimit: '',
                    expiresAt: '',
                    status: 'active'
                });
                fetchCoupons();
            } else {
                // Show detailed error message from backend
                const errorMsg = data.errors 
                    ? data.errors.map(e => e.msg).join(', ')
                    : data.message;
                alert('Error: ' + errorMsg);
            }
        } catch (err) {
            alert('Failed to save coupon: ' + err.message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleEdit = (coupon) => {
        setEditingId(coupon.id);
        setFormData({
            code: coupon.code,
            couponType: coupon.coupon_type,
            discountValue: coupon.discount_value,
            usageLimit: coupon.usage_limit || '',
            expiresAt: coupon.expires_at ? coupon.expires_at.split('T')[0] : '',
            status: coupon.status
        });
        setShowForm(true);
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to delete this coupon?')) return;

        try {
            const response = await fetch(`/api/coupons/${id}`, { method: 'DELETE' });
            const data = await response.json();

            if (data.success) {
                alert('Coupon deleted successfully');
                fetchCoupons();
            } else {
                alert('Error: ' + data.message);
            }
        } catch (err) {
            alert('Failed to delete coupon: ' + err.message);
        }
    };

    if (authLoading) return <div className="text-center py-24">Loading...</div>;

    if (!isAuthenticated || user?.role !== 'admin') {
        return <div className="text-center py-24 text-red-600">Access Denied</div>;
    }

    return (
        <div className="max-w-6xl mx-auto px-4 py-10">
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-3xl font-bold">🎟️ Coupon Management</h1>
                <button
                    onClick={() => {
                        setShowForm(!showForm);
                        setEditingId(null);
                        setFormData({
                            code: '',
                            couponType: 'percentage',
                            discountValue: '',
                            usageLimit: '',
                            expiresAt: '',
                            status: 'active'
                        });
                    }}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors"
                >
                    {showForm ? '✕ Cancel' : '+ New Coupon'}
                </button>
            </div>

            {/* Form */}
            {showForm && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 mb-8">
                    <h2 className="text-xl font-bold mb-4 text-slate-900">{editingId ? 'Edit Coupon' : 'Create New Coupon'}</h2>
                    
                    {error && (
                        <div className="mb-4 p-3 bg-red-100 border border-red-300 rounded-lg text-red-700 text-sm">
                            {error}
                        </div>
                    )}
                    
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-semibold text-slate-900 mb-2">Coupon Code *</label>
                                <input
                                    type="text"
                                    value={formData.code}
                                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                    placeholder="SUMMER20"
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 bg-white"
                                    disabled={submitting}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-900 mb-2">Discount Type *</label>
                                <select
                                    value={formData.couponType}
                                    onChange={(e) => setFormData({ ...formData, couponType: e.target.value })}
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 bg-white"
                                    disabled={submitting}
                                >
                                    <option value="percentage">Percentage (%)</option>
                                    <option value="fixed_amount">Fixed Amount ($)</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-900 mb-2">
                                    Discount Value {formData.couponType === 'percentage' ? '(%)' : '($)'} *
                                </label>
                                <input
                                    type="number"
                                    value={formData.discountValue}
                                    onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                                    placeholder="20"
                                    min="0"
                                    step="0.01"
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 bg-white"
                                    disabled={submitting}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-900 mb-2">Usage Limit (optional)</label>
                                <input
                                    type="number"
                                    value={formData.usageLimit}
                                    onChange={(e) => setFormData({ ...formData, usageLimit: e.target.value })}
                                    placeholder="100"
                                    min="0"
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 bg-white"
                                    disabled={submitting}
                                />
                                <p className="text-xs text-slate-600 mt-1">Leave empty for unlimited</p>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-900 mb-2">Expiration Date (optional)</label>
                                <input
                                    type="date"
                                    value={formData.expiresAt}
                                    onChange={(e) => setFormData({ ...formData, expiresAt: e.target.value })}
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 bg-white"
                                    disabled={submitting}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-900 mb-2">Status</label>
                                <select
                                    value={formData.status}
                                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 bg-white"
                                    disabled={submitting}
                                >
                                    <option value="active">Active</option>
                                    <option value="inactive">Inactive</option>
                                </select>
                            </div>
                        </div>

                        <div className="flex gap-3 pt-4">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowForm(false);
                                    setEditingId(null);
                                }}
                                disabled={submitting}
                                className="flex-1 px-4 py-2 border border-slate-300 text-slate-900 rounded-lg hover:bg-slate-50 font-semibold transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg font-semibold transition-colors"
                            >
                                {submitting ? 'Saving...' : editingId ? 'Update Coupon' : 'Create Coupon'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Coupons List */}
            {loading ? (
                <div className="space-y-4">
                    {[1, 2, 3].map(i => <div key={i} className="h-20 bg-slate-100 rounded-2xl animate-pulse" />)}
                </div>
            ) : coupons.length === 0 ? (
                <div className="text-center py-20">
                    <p className="text-6xl mb-4">🎟️</p>
                    <p className="text-slate-600 mb-6">No coupons yet. Create one to get started!</p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-slate-100 border-b-2 border-slate-200">
                            <tr>
                                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Code</th>
                                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Type</th>
                                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Value</th>
                                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Used / Limit</th>
                                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Expires</th>
                                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Status</th>
                                <th className="px-6 py-3 text-left text-sm font-semibold text-slate-700">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {coupons.map((coupon) => (
                                <tr key={coupon.id} className="border-b border-slate-100 hover:bg-slate-50">
                                    <td className="px-6 py-4 font-semibold text-slate-900">{coupon.code}</td>
                                    <td className="px-6 py-4 text-slate-600 font-semibold">{coupon.type === 'percentage' ? '%' : '$'}</td>
                                    <td className="px-6 py-4 font-bold text-blue-600">
                                        {coupon.type === 'percentage' 
                                            ? `${Number(coupon.amount || 0).toFixed(2)}% off` 
                                            : `$${Number(coupon.amount || 0).toFixed(2)}`}
                                    </td>
                                    <td className="px-6 py-4 text-slate-600">
                                        {coupon.used_count || 0} / {coupon.usage_limit || '∞'}
                                    </td>
                                    <td className="px-6 py-4 text-slate-600">
                                        {coupon.expires_at 
                                            ? new Date(coupon.expires_at).toLocaleDateString()
                                            : 'Never'}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                                            coupon.is_active === true
                                                ? 'bg-green-100 text-green-700'
                                                : 'bg-red-100 text-red-700'
                                        }`}>
                                            {coupon.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => handleEdit(coupon)}
                                                className="px-3 py-1 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 text-sm font-semibold transition-colors"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                onClick={() => handleDelete(coupon.id)}
                                                className="px-3 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200 text-sm font-semibold transition-colors"
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
