'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';

export default function OrderDetails() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const response = await fetch(`http://localhost:4000/api/seller/orders/${params.id}`, {
          credentials: 'include',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          setOrder(data.data.order);
          setItems(data.data.items);
          setNewStatus(data.data.order.status);
        } else if (response.status === 404) {
          router.push('/seller/orders');
        }
      } catch (error) {
        console.error('Failed to fetch order:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user && params.id) {
      fetchOrder();
    }
  }, [user, params.id, router]);

  const handleStatusUpdate = async () => {
    if (newStatus === order.status && !trackingNumber) return;

    setUpdating(true);
    try {
      const response = await fetch(`http://localhost:4000/api/seller/orders/${params.id}/status`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          status: newStatus,
          trackingNumber: newStatus === 'completed' ? trackingNumber : undefined
        })
      });

      if (response.ok) {
        const data = await response.json();
        setOrder(data.data.order);
        setTrackingNumber('');
        alert('Order status updated successfully!');
      } else {
        alert('Failed to update order status');
      }
    } catch (error) {
      console.error('Failed to update order:', error);
      alert('Error updating order status');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return <div className="text-center py-10">Loading order details...</div>;
  }

  if (!order) {
    return <div className="text-center py-10">Order not found</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/seller/orders" className="text-green-400 hover:text-green-300">
          ← Back to Orders
        </Link>
        <h1 className="text-3xl font-bold">Order {order.id.substring(0, 8)}...</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Order Info */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Details */}
          <div className="bg-gray-800 rounded-lg border border-gray-700 p-6">
            <h2 className="text-xl font-bold mb-4">Order Information</h2>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-400">Order ID</p>
                <p className="font-semibold">{order.id}</p>
              </div>
              <div>
                <p className="text-gray-400">Order Date</p>
                <p className="font-semibold">
                  {new Date(order.created_at).toLocaleDateString()}
                </p>
              </div>
              <div>
                <p className="text-gray-400">Buyer Email</p>
                <p className="font-semibold">{order.email}</p>
              </div>
              <div>
                <p className="text-gray-400">Buyer Name</p>
                <p className="font-semibold">
                  {order.first_name} {order.last_name}
                </p>
              </div>
              <div>
                <p className="text-gray-400">Phone</p>
                <p className="font-semibold">{order.phone || 'N/A'}</p>
              </div>
              <div>
                <p className="text-gray-400">Total Amount</p>
                <p className="font-bold text-green-400 text-lg">
                  ${Number(order.total_amount).toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          {/* Order Items */}
          <div className="bg-gray-800 rounded-lg border border-gray-700 p-6">
            <h2 className="text-xl font-bold mb-4">Order Items (Your Products)</h2>
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between items-center p-3 bg-gray-700 rounded"
                >
                  <div>
                    <p className="font-semibold">{item.product_name}</p>
                    <p className="text-sm text-gray-400">SKU: {item.sku}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm">Qty: {item.quantity}</p>
                    <p className="font-semibold">
                      ${(item.price * item.quantity).toFixed(2)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="mt-4 pt-4 border-t border-gray-600 text-right space-y-1">
              <p className="text-gray-400">
                Subtotal: ${items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)}
              </p>
              <p className="text-2xl font-bold text-green-400">
                Total: ${Number(order.total_amount).toFixed(2)}
              </p>
            </div>
          </div>
        </div>

        {/* Status Update */}
        <div className="bg-gray-800 rounded-lg border border-gray-700 p-6 h-fit">
          <h2 className="text-xl font-bold mb-4">Update Status</h2>

          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-400 mb-2">Current Status</p>
              <p className="text-lg font-semibold capitalize">{order.status}</p>
            </div>

            <div>
              <label className="text-sm text-gray-400 block mb-2">New Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full bg-gray-700 text-white px-4 py-2 rounded border border-gray-600"
              >
                <option value="pending">Pending</option>
                <option value="processing">Processing</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {newStatus === 'completed' && (
              <div>
                <label className="text-sm text-gray-400 block mb-2">Tracking Number (Optional)</label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="Enter tracking number (e.g., 1Z999AA10123456784)"
                  className="w-full bg-gray-700 text-white px-4 py-2 rounded border border-gray-600 focus:border-blue-500 focus:outline-none"
                />
                <p className="text-xs text-gray-500 mt-1">Buyer will receive this tracking number in the shipping email</p>
              </div>
            )}

            <button
              onClick={handleStatusUpdate}
              disabled={updating || newStatus === order.status}
              className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-semibold py-2 rounded transition"
            >
              {updating ? 'Updating...' : 'Update Status'}
            </button>

            <div className="text-xs text-gray-400 bg-gray-700 p-3 rounded">
              Last updated: {new Date(order.updated_at).toLocaleString()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
