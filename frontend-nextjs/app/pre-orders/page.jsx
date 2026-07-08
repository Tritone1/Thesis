'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Calendar, Trash2, AlertCircle, CheckCircle, Package } from 'lucide-react';

export default function PreOrdersPage() {
  const [preOrders, setPreOrders] = useState([]);
  const [backOrders, setBackOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('pre-orders');
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    fetchOrders();
  }, [user]);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      // Fetch pre-orders
      const preOrderRes = await fetch('/api/pre-orders', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (preOrderRes.ok) {
        const preOrderData = await preOrderRes.json();
        setPreOrders(preOrderData.data || []);
      }

      // Fetch back-orders
      const backOrderRes = await fetch('/api/pre-orders/user/back-orders', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (backOrderRes.ok) {
        const backOrderData = await backOrderRes.json();
        setBackOrders(backOrderData.data || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelPreOrder = async (preOrderId) => {
    if (!window.confirm('Are you sure you want to cancel this pre-order?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/pre-orders/${preOrderId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Failed to cancel pre-order');

      await fetchOrders();
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  const getStatusBadge = (status) => {
    const styles = {
      active: 'bg-blue-100 text-blue-800',
      notified: 'bg-green-100 text-green-800',
      fulfilled: 'bg-gray-100 text-gray-800',
      cancelled: 'bg-red-100 text-red-800',
      pending: 'bg-yellow-100 text-yellow-800'
    };

    return (
      <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${styles[status] || 'bg-gray-100 text-gray-800'}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        <p className="text-gray-500 mt-4">Loading orders...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Pre-Orders & Back-Orders</h1>
        <p className="text-gray-600">Manage your pre-orders and back-orders</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <div className="flex items-center gap-2 text-red-700">
            <AlertCircle className="w-5 h-5" />
            <p>{error}</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-4 mb-8 border-b">
        <button
          onClick={() => setActiveTab('pre-orders')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'pre-orders'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          <Package className="w-4 h-4 inline mr-2" />
          Pre-Orders ({preOrders.length})
        </button>
        <button
          onClick={() => setActiveTab('back-orders')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'back-orders'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          <AlertCircle className="w-4 h-4 inline mr-2" />
          Back-Orders ({backOrders.length})
        </button>
      </div>

      {/* Pre-Orders Tab */}
      {activeTab === 'pre-orders' && (
        <div>
          {preOrders.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg">
              <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">No pre-orders yet</p>
              <Link href="/products" className="text-blue-600 hover:underline">
                Browse upcoming products →
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {preOrders.map((preOrder) => (
                <div key={preOrder.id} className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">{preOrder.product_name}</h3>
                      <p className="text-sm text-gray-600 mt-1">
                        Quantity: {preOrder.quantity}
                      </p>
                    </div>
                    {getStatusBadge(preOrder.status)}
                  </div>

                  {preOrder.product_image && (
                    <img
                      src={preOrder.product_image}
                      alt={preOrder.product_name}
                      className="w-24 h-24 object-cover rounded-lg mb-4"
                    />
                  )}

                  <div className="grid grid-cols-2 gap-4 mb-4 text-sm text-gray-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      <span>
                        Expected: {preOrder.expected_date 
                          ? new Date(preOrder.expected_date).toLocaleDateString() 
                          : 'TBA'}
                      </span>
                    </div>
                    {preOrder.pre_order_price && (
                      <div>
                        <span className="font-medium text-gray-900">
                          ${preOrder.pre_order_price.toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>

                  {preOrder.status === 'notified' && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4 flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span className="text-sm text-green-700">This product is now available!</span>
                    </div>
                  )}

                  {preOrder.status === 'active' && (
                    <button
                      onClick={() => handleCancelPreOrder(preOrder.id)}
                      className="flex items-center gap-2 px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      Cancel Pre-Order
                    </button>
                  )}

                  <div className="text-xs text-gray-500 mt-4">
                    Pre-ordered on {new Date(preOrder.created_at).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Back-Orders Tab */}
      {activeTab === 'back-orders' && (
        <div>
          {backOrders.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg">
              <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No back-orders yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {backOrders.map((backOrder) => (
                <div key={backOrder.id} className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">{backOrder.product_name}</h3>
                      <p className="text-sm text-gray-600 mt-1">
                        Order #: {backOrder.order_number}
                      </p>
                      <p className="text-sm text-gray-600">
                        Quantity: {backOrder.quantity} (Position: #{backOrder.priority_position})
                      </p>
                    </div>
                    {getStatusBadge(backOrder.status)}
                  </div>

                  {backOrder.product_image && (
                    <img
                      src={backOrder.product_image}
                      alt={backOrder.product_name}
                      className="w-24 h-24 object-cover rounded-lg mb-4"
                    />
                  )}

                  {backOrder.expected_restock && (
                    <div className="flex items-center gap-2 text-sm text-gray-600 mb-4">
                      <Calendar className="w-4 h-4" />
                      <span>
                        Expected restock: {new Date(backOrder.expected_restock).toLocaleDateString()}
                      </span>
                    </div>
                  )}

                  {backOrder.status === 'notified' && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4 flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span className="text-sm text-green-700">This item is back in stock! We're processing your order.</span>
                    </div>
                  )}

                  <div className="text-xs text-gray-500 mt-4">
                    Back-ordered on {new Date(backOrder.queued_at).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
