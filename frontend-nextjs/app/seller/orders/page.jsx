'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { sellerAPI } from '@/lib/api';

const STATUS_OPTIONS = ['pending', 'processing', 'completed', 'cancelled'];

const STATUS_STYLES = {
  pending: 'bg-yellow-900/50 text-yellow-300 border border-yellow-700',
  processing: 'bg-blue-900/50 text-blue-300 border border-blue-700',
  completed: 'bg-green-900/50 text-green-300 border border-green-700',
  cancelled: 'bg-red-900/50 text-red-300 border border-red-700',
  shipped: 'bg-purple-900/50 text-purple-300 border border-purple-700',
  ready: 'bg-teal-900/50 text-teal-300 border border-teal-700',
};

export default function SellerOrdersPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const router = useRouter();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [expandedOrder, setExpandedOrder] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(null);
  const [trackingModal, setTrackingModal] = useState(null); // { orderId, orderNumber }
  const [trackingInput, setTrackingInput] = useState('');

  useEffect(() => {
    if (!authLoading) {
      if (!isAuthenticated) { router.push('/login'); return; }
      if (user?.role !== 'seller' && user?.role !== 'admin') { router.push('/dashboard'); return; }
    }
  }, [isAuthenticated, authLoading, user]);

  useEffect(() => {
    if (isAuthenticated) fetchOrders();
  }, [isAuthenticated, page, statusFilter]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = { page };
      if (statusFilter) params.status = statusFilter;
      const res = await sellerAPI.getOrders(params);
      setOrders(res.data?.orders || []);
      setTotalPages(res.data?.pagination?.totalPages || 1);
    } catch (err) {
      console.error('Fetch orders error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (orderId, newStatus, trackingNum = null) => {
    setUpdatingStatus(orderId);
    try {
      await sellerAPI.updateOrderStatus(orderId, newStatus, trackingNum);
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
      );
    } catch (err) {
      alert('Failed to update status: ' + err.message);
    } finally {
      setUpdatingStatus(null);
    }
  };

  const handleMarkAsCompleted = (orderId, orderNumber) => {
    setTrackingModal({ orderId, orderNumber });
    setTrackingInput('');
  };

  const submitTracking = async () => {
    if (!trackingModal) return;
    
    if (!trackingInput.trim()) {
      alert('Please enter a tracking number');
      return;
    }

    await handleStatusUpdate(trackingModal.orderId, 'completed', trackingInput);
    setTrackingModal(null);
    setTrackingInput('');
  };

  const toggleExpand = async (orderId) => {
    if (expandedOrder?.id === orderId) {
      setExpandedOrder(null);
      return;
    }
    try {
      const res = await sellerAPI.getOrderById(orderId);
      setExpandedOrder({ id: orderId, ...res.data });
    } catch (err) {
      console.error('Fetch order details error:', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Orders</h1>
          <p className="text-gray-400 text-sm mt-1">Manage orders for your products</p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold text-white">{orders.length}</p>
          <p className="text-xs text-gray-400">showing</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-gray-800 rounded-xl p-4 border border-gray-700 flex flex-wrap gap-3 items-center">
        <label className="text-sm text-gray-400">Filter by status:</label>
        <div className="flex flex-wrap gap-2">
          {['', ...STATUS_OPTIONS].map((s) => (
            <button
              key={s}
              onClick={() => { setStatusFilter(s); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                statusFilter === s
                  ? 'bg-green-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              {s === '' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="bg-gray-800 rounded-xl border border-gray-700 p-12 text-center">
          <div className="text-5xl mb-3">📭</div>
          <p className="text-gray-300 font-semibold">No orders yet</p>
          <p className="text-gray-500 text-sm mt-2">Orders for your products will appear here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div
              key={order.id}
              className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden"
            >
              {/* Order Row */}
              <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <div className="flex items-center gap-3">
                    <p className="font-bold text-white">Order #{order.id}</p>
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium capitalize ${
                      STATUS_STYLES[order.status] || 'bg-gray-700 text-gray-300'
                    }`}>
                      {order.status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-400 mt-1">
                    {order.first_name} {order.last_name} · {order.email}
                  </p>
                  <p className="text-xs text-gray-500">
                    {new Date(order.created_at).toLocaleDateString('en-US', {
                      year: 'numeric', month: 'long', day: 'numeric'
                    })} · {order.item_count} item{order.item_count > 1 ? 's' : ''}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="text-xl font-bold text-green-400">
                    ${Number(order.total_amount || 0).toFixed(2)}
                  </span>

                  {/* Status Dropdown */}
                  <div className="relative">
                    <select
                      value={order.status}
                      onChange={(e) => handleStatusUpdate(order.id, e.target.value)}
                      disabled={updatingStatus === order.id}
                      className="appearance-none bg-gray-700 border border-gray-600 text-white text-sm px-3 py-2 pr-8 rounded-lg focus:outline-none focus:border-green-500 disabled:opacity-50 cursor-pointer"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                    <span className="absolute right-2 top-2.5 text-gray-400 pointer-events-none text-xs">▾</span>
                  </div>

                  <button
                    onClick={() => toggleExpand(order.id)}
                    className="text-gray-400 hover:text-white text-sm font-medium transition"
                  >
                    {expandedOrder?.id === order.id ? 'Hide ▲' : 'Details ▼'}
                  </button>
                </div>
              </div>

              {/* Expanded Order Details */}
              {expandedOrder?.id === order.id && (
                <div className="border-t border-gray-700 p-5 bg-gray-750">
                  <h4 className="font-semibold text-gray-300 mb-3 text-sm">Order Items</h4>
                  <div className="space-y-2">
                    {expandedOrder.items?.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between bg-gray-700 p-3 rounded-lg"
                      >
                        <div>
                          <p className="font-medium text-white text-sm">{item.product_name}</p>
                          {item.product_sku && (
                            <p className="text-xs text-gray-400">SKU: {item.product_sku}</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-white text-sm">
                            ${Number(item.price || 0).toFixed(2)} × {item.quantity}
                          </p>
                          <p className="text-xs text-gray-400">
                            Subtotal: ${(Number(item.price || 0) * item.quantity).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {expandedOrder.order && (
                    <div className="mt-4 pt-4 border-t border-gray-700 grid sm:grid-cols-3 gap-3 text-sm">
                      <div>
                        <span className="text-gray-400">Subtotal: </span>
                        <span className="text-white font-medium">
                          ${Number(expandedOrder.order.subtotal || 0).toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-400">Shipping: </span>
                        <span className="text-white font-medium">
                          ${Number(expandedOrder.order.shipping_amount || 0).toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-400">Total: </span>
                        <span className="text-green-400 font-bold">
                          ${Number(expandedOrder.order.total_amount || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Quick Status Buttons (like OAVM's Mark as Ready) */}
                  {(order.status === 'pending') && (
                    <div className="mt-4 flex gap-3">
                      <button
                        onClick={() => handleStatusUpdate(order.id, 'processing')}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition"
                      >
                        Mark as Processing
                      </button>
                    </div>
                  )}
                  {(order.status === 'processing') && (
                    <div className="mt-4 flex gap-3">
                      <button
                        onClick={() => handleMarkAsCompleted(order.id, order.order_number)}
                        className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition"
                      >
                        Mark as Completed
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-between items-center">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-sm disabled:opacity-40 transition"
          >
            Previous
          </button>
          <span className="text-gray-400 text-sm">Page {page} of {totalPages}</span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg text-sm disabled:opacity-40 transition"
          >
            Next
          </button>
        </div>
      )}

      {/* Tracking Number Modal */}
      {trackingModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-lg border border-gray-700 p-6 max-w-md w-full">
            <h2 className="text-2xl font-bold text-white mb-2">Mark as Completed</h2>
            <p className="text-gray-400 mb-4">
              Please enter the tracking number for order <span className="text-green-400 font-semibold">{trackingModal.orderNumber}</span>
            </p>
            
            <input
              type="text"
              value={trackingInput}
              onChange={(e) => setTrackingInput(e.target.value)}
              placeholder="e.g., 1Z999AA10123456784"
              className="w-full px-4 py-3 bg-gray-700 border border-gray-600 text-white rounded-lg focus:outline-none focus:border-green-500 mb-4"
              onKeyPress={(e) => e.key === 'Enter' && submitTracking()}
              autoFocus
            />

            <p className="text-xs text-gray-500 mb-6">
              📧 The buyer will receive a shipping email with this tracking number.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setTrackingModal(null);
                  setTrackingInput('');
                }}
                className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium transition"
              >
                Cancel
              </button>
              <button
                onClick={submitTracking}
                disabled={!trackingInput.trim()}
                className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-lg font-medium transition"
              >
                Confirm & Send Email
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
