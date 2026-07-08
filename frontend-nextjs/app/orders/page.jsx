'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ordersAPI } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';

const STATUS_COLORS = {
    pending: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    processing: 'bg-blue-50 text-blue-700 border-blue-200',
    shipped: 'bg-purple-50 text-purple-700 border-purple-200',
    delivered: 'bg-green-50 text-green-700 border-green-200',
    completed: 'bg-green-50 text-green-700 border-green-200',
    cancelled: 'bg-red-50 text-red-700 border-red-200',
    refunded: 'bg-orange-50 text-orange-700 border-orange-200',
};

const RETURN_STATUS_COLORS = {
    requested: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    approved: 'bg-blue-50 text-blue-700 border-blue-200',
    rejected: 'bg-red-50 text-red-700 border-red-200',
    in_transit: 'bg-purple-50 text-purple-700 border-purple-200',
    received: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    refunded: 'bg-green-50 text-green-700 border-green-200',
    refund_pending: 'bg-orange-50 text-orange-700 border-orange-200',
};

export default function OrdersPage() {
    const { isAuthenticated, loading: authLoading } = useAuth();
    const router = useRouter();
    const [orders, setOrders] = useState([]);
    const [returns, setReturns] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [tab, setTab] = useState('orders'); // 'orders' or 'returns'
    const [showReturnForm, setShowReturnForm] = useState(false);
    const [returnForm, setReturnForm] = useState({
        reason: '',
        items: []
    });
    const [submittingReturn, setSubmittingReturn] = useState(false);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/login');
    }, [isAuthenticated, authLoading, router]);

    useEffect(() => {
        if (!isAuthenticated) return;
        setLoading(true);
        Promise.all([
            ordersAPI.getAll({ page, limit: 10 }).then(res => {
                setOrders(res.data?.orders || []);
                setPagination(res.data?.pagination || null);
            }),
            fetch('/api/returns')
                .then(res => res.json())
                .then(data => setReturns(data.data || []))
        ]).catch(err => {
            console.error('Failed to load data:', err);
        }).finally(() => setLoading(false));
    }, [isAuthenticated, page]);

    const handleReturnRequest = (order) => {
        setSelectedOrder(order);
        setReturnForm({
            reason: '',
            items: order.items?.map(item => ({ productId: item.product_id, quantity: item.quantity })) || []
        });
        setShowReturnForm(true);
    };

    const submitReturnRequest = async () => {
        if (!returnForm.reason.trim()) {
            alert('Please provide a reason for return');
            return;
        }

        setSubmittingReturn(true);
        try {
            const response = await fetch('/api/returns/request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    orderId: selectedOrder.id,
                    reason: returnForm.reason,
                    items: returnForm.items
                })
            });

            const data = await response.json();

            if (data.success) {
                alert('Return request submitted! RMA: ' + data.data.rmaNumber);
                setShowReturnForm(false);
                setSelectedOrder(null);
                // Refresh returns list
                fetch('/api/returns')
                    .then(res => res.json())
                    .then(data => setReturns(data.data || []));
            } else {
                alert('Failed: ' + data.message);
            }
        } catch (err) {
            alert('Error submitting return: ' + err.message);
        } finally {
            setSubmittingReturn(false);
        }
    };

    if (authLoading) return <div className="text-center py-24">Loading...</div>;

    return (
        <div className="max-w-6xl mx-auto px-4 py-10">
            <h1 className="text-3xl font-bold mb-8">My Account</h1>
            
            {/* Tab Navigation */}
            <div className="flex gap-4 mb-8 border-b border-slate-200">
                <button
                    onClick={() => { setTab('orders'); setSelectedOrder(null); }}
                    className={`px-4 py-3 font-semibold border-b-2 transition-colors ${
                        tab === 'orders'
                            ? 'border-blue-600 text-blue-600'
                            : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                >
                    📦 My Orders ({orders.length})
                </button>
                <button
                    onClick={() => { setTab('returns'); setSelectedOrder(null); }}
                    className={`px-4 py-3 font-semibold border-b-2 transition-colors ${
                        tab === 'returns'
                            ? 'border-blue-600 text-blue-600'
                            : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                >
                    ↩️ Returns ({returns.length})
                </button>
            </div>

            {/* Orders Tab */}
            {tab === 'orders' && (
                <div>
                    {loading ? (
                        <div className="space-y-4">
                            {[1, 2, 3].map(i => <div key={i} className="h-24 bg-slate-100 rounded-2xl animate-pulse" />)}
                        </div>
                    ) : orders.length === 0 ? (
                        <div className="text-center py-20">
                            <p className="text-6xl mb-4">🛒</p>
                            <p className="text-slate-600 mb-6">No orders yet.</p>
                            <Link href="/products" className="inline-block px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
                                Start Shopping
                            </Link>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {orders.map(order => (
                                <div key={order.id}>
                                    <div 
                                        onClick={() => setSelectedOrder(selectedOrder?.id === order.id ? null : order)}
                                        className="bg-white rounded-2xl border p-5 cursor-pointer hover:shadow-md transition-shadow"
                                    >
                                        <div className="flex justify-between items-center">
                                            <div>
                                                <p className="font-bold">{order.order_number}</p>
                                                <p className="text-xs text-slate-500">{new Date(order.created_at).toLocaleDateString()}</p>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <span className={`text-xs px-3 py-1 rounded-full border capitalize ${STATUS_COLORS[order.status] || ''}`}>
                                                    {order.status}
                                                </span>
                                                <span className="font-bold">${Number(order.total_amount).toFixed(2)}</span>
                                                <span className="text-xl">{selectedOrder?.id === order.id ? '▼' : '▶'}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Expanded order details */}
                                    {selectedOrder?.id === order.id && (
                                        <div className="bg-slate-50 border border-t-0 rounded-b-2xl p-6 space-y-4">
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <p className="text-sm text-slate-600">Subtotal</p>
                                                    <p className="font-bold">${Number(order.subtotal || 0).toFixed(2)}</p>
                                                </div>
                                                {order.discount_amount && Number(order.discount_amount) > 0 && (
                                                    <div>
                                                        <p className="text-sm text-slate-600">Discount</p>
                                                        <p className="font-bold text-green-600">-${Number(order.discount_amount || 0).toFixed(2)}</p>
                                                    </div>
                                                )}
                                                <div>
                                                    <p className="text-sm text-slate-600">Shipping</p>
                                                    <p className="font-bold">${Number(order.shipping_amount || 0).toFixed(2)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-sm text-slate-600">Payment Status</p>
                                                    <p className="font-bold capitalize">{order.payment_status}</p>
                                                </div>
                                            </div>

                                            {order.items && (
                                                <div>
                                                    <p className="font-semibold text-slate-900 mb-3">Items</p>
                                                    <div className="space-y-2">
                                                        {order.items.map((item, i) => (
                                                            <div key={i} className="flex justify-between text-sm text-slate-700">
                                                                <span>{item.product_name} ×{item.quantity}</span>
                                                                <span>${(item.price * item.quantity).toFixed(2)}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            <div className="pt-4 border-t">
                                                {order.status === 'delivered' && (
                                                    <button
                                                        onClick={() => handleReturnRequest(order)}
                                                        className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-sm font-semibold transition-colors"
                                                    >
                                                        ↩️ Request Return
                                                    </button>
                                                )}
                                                {order.status === 'refunded' && (
                                                    <p className="text-sm text-green-600 font-semibold">✓ Refund processed</p>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Returns Tab */}
            {tab === 'returns' && (
                <div>
                    {loading ? (
                        <div className="space-y-4">
                            {[1, 2].map(i => <div key={i} className="h-24 bg-slate-100 rounded-2xl animate-pulse" />)}
                        </div>
                    ) : returns.length === 0 ? (
                        <div className="text-center py-20">
                            <p className="text-6xl mb-4">📋</p>
                            <p className="text-slate-600">No returns yet.</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {returns.map(ret => (
                                <div key={ret.id} className="bg-white rounded-2xl border p-5">
                                    <div className="flex justify-between items-start mb-3">
                                        <div>
                                            <p className="font-bold">{ret.rma_number}</p>
                                            <p className="text-sm text-slate-500">Order: {ret.order_number}</p>
                                            <p className="text-xs text-slate-400 mt-1">{new Date(ret.created_at).toLocaleDateString()}</p>
                                        </div>
                                        <span className={`text-xs px-3 py-1 rounded-full border capitalize ${RETURN_STATUS_COLORS[ret.status] || ''}`}>
                                            {ret.status.replace('_', ' ')}
                                        </span>
                                    </div>
                                    <div className="space-y-2 text-sm mb-3">
                                        <p><strong>Reason:</strong> {ret.reason}</p>
                                        {ret.refund_amount && (
                                            <p><strong>Refund Amount:</strong> ${ret.refund_amount.toFixed(2)}</p>
                                        )}
                                    </div>
                                    {ret.notes && (
                                        <p className="text-xs text-slate-600 italic bg-slate-50 p-2 rounded">
                                            <strong>Note:</strong> {ret.notes}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Return Request Modal */}
            {showReturnForm && selectedOrder && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6">
                        <h2 className="text-2xl font-bold mb-4">Request Return</h2>
                        <p className="text-sm text-slate-600 mb-4">Order: {selectedOrder.order_number}</p>

                        <div className="mb-4">
                            <label className="block text-sm font-semibold text-slate-700 mb-2">
                                Return Reason *
                            </label>
                            <textarea
                                value={returnForm.reason}
                                onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
                                placeholder="Please explain why you want to return this order..."
                                className="w-full px-4 py-3 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500"
                                rows={4}
                            />
                            <p className="text-xs text-slate-500 mt-1">Min. 10 characters required</p>
                        </div>

                        {selectedOrder.items && (
                            <div className="mb-4">
                                <p className="text-sm font-semibold text-slate-700 mb-2">Items to Return</p>
                                <div className="space-y-2">
                                    {selectedOrder.items.map((item, i) => (
                                        <p key={i} className="text-sm text-slate-600">
                                            • {item.product_name} ×{item.quantity}
                                        </p>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="flex gap-3">
                            <button
                                onClick={() => { setShowReturnForm(false); setSelectedOrder(null); }}
                                disabled={submittingReturn}
                                className="flex-1 px-4 py-3 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 font-semibold transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={submitReturnRequest}
                                disabled={submittingReturn || returnForm.reason.length < 10}
                                className="flex-1 px-4 py-3 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-400 text-white rounded-lg font-semibold transition-colors"
                            >
                                {submittingReturn ? 'Submitting...' : 'Submit Return'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
