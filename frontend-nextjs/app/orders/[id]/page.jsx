'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';
import Link from 'next/link';
import PickupStatusDisplay from '../../../components/PickupStatusDisplay';

export default function OrderDetailsPage({ params }) {
  const { orderId } = params;
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    fetchOrderDetails();
  }, [user, orderId]);

  const fetchOrderDetails = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/orders/${orderId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch order details');
      }

      const data = await response.json();
      setOrder(data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        <p className="text-gray-500 mt-4">Loading order details...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 mb-6">
          <p className="text-red-700 font-medium">{error || 'Order not found'}</p>
        </div>
        <Link href="/orders" className="text-blue-600 hover:underline">
          ← Back to Orders
        </Link>
      </div>
    );
  }

  const items = order.items || [];
  const subtotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="mb-8">
        <Link href="/orders" className="text-blue-600 hover:underline text-sm">
          ← Back to Orders
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 mt-4">Order #{order.order_number || order.id}</h1>
        <p className="text-gray-500 mt-1">
          Placed on {new Date(order.created_at).toLocaleDateString()} at {new Date(order.created_at).toLocaleTimeString()}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          {/* Pickup Status */}
          <div className="mb-8">
            <PickupStatusDisplay orderId={orderId} />
          </div>

          {/* Order Items */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6 mb-8">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Order Items</h2>
            <div className="space-y-4">
              {items.map((item) => (
                <div key={item.id} className="flex gap-4 pb-4 border-b last:border-b-0 last:pb-0">
                  <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center text-2xl flex-shrink-0">
                    {item.image ? (
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded-lg" />
                    ) : (
                      '📦'
                    )}
                  </div>
                  <div className="flex-grow">
                    <h3 className="font-semibold text-gray-900">{item.name}</h3>
                    <p className="text-sm text-gray-500 mt-1">
                      ${item.price.toFixed(2)} × {item.quantity}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-gray-900">${(item.price * item.quantity).toFixed(2)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Shipping/Delivery Info */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Delivery Information</h2>
            
            {order.billing_address ? (
              <div className="space-y-3">
                <p className="text-sm text-gray-500">Delivery Address</p>
                <div className="text-gray-900">
                  <p className="font-medium">
                    {order.billing_address.firstName} {order.billing_address.lastName}
                  </p>
                  <p>{order.billing_address.address}</p>
                  <p>
                    {order.billing_address.city}, {order.billing_address.state} {order.billing_address.postalCode}
                  </p>
                  <p>{order.billing_address.country}</p>
                  {order.billing_address.phone && (
                    <p className="mt-2">📞 {order.billing_address.phone}</p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-gray-500">No delivery address on file</p>
            )}
          </div>
        </div>

        {/* Order Summary Sidebar */}
        <div>
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6 sticky top-24">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Order Summary</h3>
            
            <div className="space-y-3 mb-4 pb-4 border-b">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span className="font-medium text-gray-900">${subtotal.toFixed(2)}</span>
              </div>

              {order.discount_amount && order.discount_amount > 0 && (
                <div className="flex justify-between text-sm text-green-600 font-semibold">
                  <span>Discount</span>
                  <span>-${order.discount_amount.toFixed(2)}</span>
                </div>
              )}

              {order.tax_amount && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Tax</span>
                  <span className="font-medium text-gray-900">${order.tax_amount.toFixed(2)}</span>
                </div>
              )}

              {order.shipping_cost && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Shipping</span>
                  <span className="font-medium text-gray-900">
                    {order.shipping_cost === 0 ? (
                      <span className="text-green-600">Free</span>
                    ) : (
                      `$${order.shipping_cost.toFixed(2)}`
                    )}
                  </span>
                </div>
              )}
            </div>

            <div className="flex justify-between font-bold text-lg text-gray-900 mb-4">
              <span>Total</span>
              <span>${(order.total_amount || 0).toFixed(2)}</span>
            </div>

            <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{
              backgroundColor: 
                order.status === 'delivered' ? '#dcfce7' :
                order.status === 'shipped' ? '#dbeafe' :
                order.status === 'processing' ? '#fef3c7' :
                order.status === 'cancelled' ? '#fee2e2' :
                '#f3f4f6',
              color:
                order.status === 'delivered' ? '#166534' :
                order.status === 'shipped' ? '#1e40af' :
                order.status === 'processing' ? '#92400e' :
                order.status === 'cancelled' ? '#991b1b' :
                '#374151'
            }}>
              <span className="text-sm font-semibold">
                Status: {order.status?.charAt(0).toUpperCase() + order.status?.slice(1) || 'Unknown'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
