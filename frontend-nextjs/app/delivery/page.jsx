'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

export default function DeliveryPage() {
  const { token } = useAuth();
  const [searchValue, setSearchValue] = useState('');
  const [searchType, setSearchType] = useState('tracking'); // 'tracking' or 'order'
  const [shipment, setShipment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('search');

  const handleTrack = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');
      
      let endpoint;
      // Remove # if user included it in order number
      const cleanValue = searchValue.replace('#', '');
      
      if (searchType === 'order') {
        endpoint = `/api/tracking/order-track/${cleanValue}`;
      } else {
        endpoint = `/api/tracking/track/${cleanValue}`;
      }
      
      const res = await fetch(endpoint);
      const data = await res.json();
      
      if (data.success) {
        setShipment(data.data);
        setError('');
      } else {
        setError(data.message || 'Not found');
        setShipment(null);
      }
    } catch (err) {
      setError('Error searching');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    const statusColorMap = {
      'pending': 'bg-yellow-600',
      'processing': 'bg-blue-600',
      'shipped': 'bg-blue-500',
      'in_transit': 'bg-purple-600',
      'delivered': 'bg-green-600',
      'returned': 'bg-red-600'
    };
    return statusColorMap[status] || 'bg-gray-600';
  };

  const getStatusLabel = (status) => {
    const labels = {
      'pending': '⏳ Pending',
      'processing': '🏭 In Warehouse',
      'shipped': '📦 Shipped',
      'in_transit': '🚚 In Transit',
      'arriving': '🚗 Out for Delivery',
      'delivered': '✅ Delivered',
      'completed': '📦 Shipped',
      'returned': '↩️ Returned'
    };
    return labels[status] || status;
  };

  const getStatusDescription = (status) => {
    const descriptions = {
      'pending': 'Order received, waiting to be processed',
      'processing': 'Your order is being prepared in our warehouse',
      'shipped': 'Your package has been picked up by the carrier',
      'in_transit': 'Your package is on its way to you',
      'arriving': 'Out for delivery - should arrive today!',
      'delivered': 'Package delivered successfully',
      'completed': 'Your order has been shipped',
      'cancelled': 'Order cancelled',
      'refunded': 'Order refunded'
    };
    return descriptions[status] || 'Status updated';
  };

  const isStatusActive = (checkStatus, currentStatus) => {
    const statusOrder = ['pending', 'processing', 'shipped', 'in_transit', 'arriving', 'delivered', 'completed'];
    const currentIndex = statusOrder.indexOf(currentStatus);
    const checkIndex = statusOrder.indexOf(checkStatus);
    return checkIndex <= currentIndex;
  };

  const getCurrentStage = (status) => {
    // Map order statuses to current stage
    if (status === 'processing' || status === 'pending') return 'processing';
    if (status === 'shipped' || status === 'in_transit') return 'shipped';
    if (status === 'arriving') return 'arriving';
    if (status === 'delivered' || status === 'completed') return 'delivered';
    return status;
  };

  return (
    <div className="min-h-screen bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-8">🚚 Track Your Delivery</h1>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-gray-700">
          <button
            onClick={() => setActiveTab('search')}
            className={`px-6 py-3 font-semibold transition ${
              activeTab === 'search'
                ? 'text-green-400 border-b-2 border-green-400'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Track Shipment
          </button>
          {token && (
            <button
              onClick={() => setActiveTab('orders')}
              className={`px-6 py-3 font-semibold transition ${
                activeTab === 'orders'
                  ? 'text-green-400 border-b-2 border-green-400'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              My Deliveries
            </button>
          )}
        </div>

        {/* Search Tab */}
        {activeTab === 'search' && (
          <div>
            <form onSubmit={handleTrack} className="mb-8">
              <div className="flex flex-col gap-3 mb-3">
                <label className="text-sm text-gray-400">Search by:</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      value="tracking"
                      checked={searchType === 'tracking'}
                      onChange={(e) => setSearchType(e.target.value)}
                      className="w-4 h-4"
                    />
                    <span className="text-white">Tracking Number</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      value="order"
                      checked={searchType === 'order'}
                      onChange={(e) => setSearchType(e.target.value)}
                      className="w-4 h-4"
                    />
                    <span className="text-white">Order Number</span>
                  </label>
                </div>
              </div>
              <div className="flex flex-col md:flex-row gap-3">
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  placeholder={searchType === 'order' ? "Enter order number (e.g., ORD-...)" : "Enter tracking number..."}
                  className="flex-1 px-4 py-3 bg-gray-800 text-white border border-gray-700 rounded-lg focus:outline-none focus:border-green-500"
                  required
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-3 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white rounded-lg font-medium transition"
                >
                  {loading ? 'Searching...' : 'Search'}
                </button>
              </div>
            </form>

            {error && (
              <div className="bg-red-900 text-red-100 p-4 rounded-lg mb-4">
                {error}
              </div>
            )}

            {shipment && (
              <div className="space-y-6">
                {/* Determine data format */}
                {(() => {
                  // Check if response is from order-track (has order and shipments properties)
                  const isOrderTrack = shipment.order && Array.isArray(shipment.shipments);
                  const orderData = isOrderTrack ? shipment.order : shipment;
                  const shipmentsData = isOrderTrack ? shipment.shipments : [shipment];

                  return (
                    <>
                      {/* Order Summary */}
                      <div className="bg-gray-800 p-6 rounded-lg">
                        <h2 className="text-xl font-bold text-white mb-4">Order Information</h2>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                          <div>
                            <p className="text-gray-400 text-sm">Order Number</p>
                            <p className="text-white font-semibold">{orderData.order_number}</p>
                          </div>
                          <div>
                            <p className="text-gray-400 text-sm">Total Amount</p>
                            <p className="text-green-400 font-semibold">${orderData.total_amount}</p>
                          </div>
                          <div>
                            <p className="text-gray-400 text-sm">Order Date</p>
                            <p className="text-white font-semibold">{new Date(orderData.created_at).toLocaleDateString()}</p>
                          </div>
                        </div>
                      </div>

                      {/* Shipments */}
                      {shipmentsData.length > 0 ? (
                        shipmentsData.map((ship, idx) => (
                          <div key={idx} className="space-y-4">
                            {/* Status Progress Summary - Quick Visual */}
                            <div className="bg-gradient-to-r from-blue-900 to-blue-800 p-6 rounded-lg border border-blue-600">
                              <div className="text-blue-200 text-sm font-semibold mb-4">Order Journey</div>
                              <div className="flex justify-between items-center gap-3 text-center">
                                {/* Processing */}
                                <div className={`flex flex-col items-center flex-1 p-3 rounded-lg transition ${getCurrentStage(ship.status) === 'processing' ? 'bg-yellow-500 bg-opacity-30 border-2 border-yellow-400' : ''}`}>
                                  <div className={`text-3xl mb-2 ${isStatusActive('processing', ship.status) ? '' : 'opacity-50'}`}>
                                    🛒
                                  </div>
                                  <div className={`text-xs font-semibold ${getCurrentStage(ship.status) === 'processing' ? 'text-yellow-300' : 'text-white'}`}>Processing</div>
                                  {isStatusActive('processing', ship.status) && getCurrentStage(ship.status) !== 'processing' && (
                                    <div className="text-xs text-green-300 mt-1">✓</div>
                                  )}
                                  {getCurrentStage(ship.status) === 'processing' && (
                                    <div className="text-xs text-yellow-300 mt-1 animate-pulse">● Active</div>
                                  )}
                                </div>

                                {/* Line */}
                                <div className={`flex-1 h-1 rounded-full ${isStatusActive('shipped', ship.status) ? 'bg-green-500' : 'bg-blue-600'}`}></div>

                                {/* Shipped */}
                                <div className={`flex flex-col items-center flex-1 p-3 rounded-lg transition ${getCurrentStage(ship.status) === 'shipped' ? 'bg-yellow-500 bg-opacity-30 border-2 border-yellow-400' : ''}`}>
                                  <div className={`text-3xl mb-2 ${isStatusActive('shipped', ship.status) ? '' : 'opacity-50'}`}>
                                    📦
                                  </div>
                                  <div className={`text-xs font-semibold ${getCurrentStage(ship.status) === 'shipped' ? 'text-yellow-300' : 'text-white'}`}>Shipped</div>
                                  {isStatusActive('shipped', ship.status) && getCurrentStage(ship.status) !== 'shipped' && (
                                    <div className="text-xs text-green-300 mt-1">✓</div>
                                  )}
                                  {getCurrentStage(ship.status) === 'shipped' && (
                                    <div className="text-xs text-yellow-300 mt-1 animate-pulse">● Active</div>
                                  )}
                                </div>

                                {/* Line */}
                                <div className={`flex-1 h-1 rounded-full ${isStatusActive('arriving', ship.status) ? 'bg-green-500' : 'bg-blue-600'}`}></div>

                                {/* Arriving */}
                                <div className={`flex flex-col items-center flex-1 p-3 rounded-lg transition ${getCurrentStage(ship.status) === 'arriving' ? 'bg-yellow-500 bg-opacity-30 border-2 border-yellow-400' : ''}`}>
                                  <div className={`text-3xl mb-2 ${isStatusActive('arriving', ship.status) ? '' : 'opacity-50'}`}>
                                    🚚
                                  </div>
                                  <div className={`text-xs font-semibold ${getCurrentStage(ship.status) === 'arriving' ? 'text-yellow-300' : 'text-white'}`}>Arriving</div>
                                  {isStatusActive('arriving', ship.status) && getCurrentStage(ship.status) !== 'arriving' && (
                                    <div className="text-xs text-green-300 mt-1">✓</div>
                                  )}
                                  {getCurrentStage(ship.status) === 'arriving' && (
                                    <div className="text-xs text-yellow-300 mt-1 animate-pulse">● Active</div>
                                  )}
                                </div>

                                {/* Line */}
                                <div className={`flex-1 h-1 rounded-full ${isStatusActive('delivered', ship.status) ? 'bg-green-500' : 'bg-blue-600'}`}></div>

                                {/* Delivered */}
                                <div className={`flex flex-col items-center flex-1 p-3 rounded-lg transition ${getCurrentStage(ship.status) === 'delivered' ? 'bg-yellow-500 bg-opacity-30 border-2 border-yellow-400' : ''}`}>
                                  <div className={`text-3xl mb-2 ${isStatusActive('delivered', ship.status) ? '' : 'opacity-50'}`}>
                                    ✅
                                  </div>
                                  <div className={`text-xs font-semibold ${getCurrentStage(ship.status) === 'delivered' ? 'text-yellow-300' : 'text-white'}`}>Delivered</div>
                                  {isStatusActive('delivered', ship.status) && getCurrentStage(ship.status) !== 'delivered' && (
                                    <div className="text-xs text-green-300 mt-1">✓</div>
                                  )}
                                  {getCurrentStage(ship.status) === 'delivered' && (
                                    <div className="text-xs text-yellow-300 mt-1 animate-pulse">● Active</div>
                                  )}
                                </div>
                              </div>
                            </div>
                            {/* Tracking Number Card - Prominent */}
                            {ship.tracking_number && (
                              <div className="bg-green-900 border-2 border-green-400 p-6 rounded-lg">
                                <div className="text-green-300 text-sm font-semibold mb-2">TRACKING NUMBER</div>
                                <div className="bg-white p-3 rounded text-center mb-3">
                                  <div className="font-mono text-2xl font-bold text-green-600 break-all">{ship.tracking_number}</div>
                                </div>
                                {ship.carrier && (
                                  <div className="text-green-200 text-sm">📍 Carrier: <span className="font-semibold">{ship.carrier}</span></div>
                                )}
                              </div>
                            )}

                            {/* Current Status */}
                            <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
                              <div className="flex items-center justify-between mb-4">
                                <h2 className="text-xl font-bold text-white">Shipment Status</h2>
                                <div className={`inline-block px-4 py-2 rounded-lg font-bold text-white ${getStatusColor(ship.status)}`}>
                                  {getStatusLabel(ship.status)}
                                </div>
                              </div>
                              <p className="text-gray-300">{getStatusDescription(ship.status)}</p>
                              
                              {/* Current Location */}
                              {ship.location && (
                                <div className="mt-4 p-4 bg-gray-700 rounded-lg">
                                  <div className="text-gray-300 text-sm mb-1">Current Location:</div>
                                  <div className="text-white font-semibold text-lg">📍 {ship.location}</div>
                                </div>
                              )}
                            </div>

                            {/* Status Progress Timeline */}
                            <div className="bg-gray-800 p-6 rounded-lg border border-gray-700">
                              <h2 className="text-xl font-bold text-white mb-6">Delivery Journey</h2>
                              <div className="space-y-0">
                                {/* Pending/Processing */}
                                <div className="flex gap-4 items-start pb-6">
                                  <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${isStatusActive('processing', ship.status) ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-400'}`}>
                                    🏭
                                  </div>
                                  <div className="flex-grow">
                                    <div className="font-semibold text-white">Preparing Order</div>
                                    <div className="text-sm text-gray-400">Your order is being prepared at our warehouse</div>
                                  </div>
                                  {isStatusActive('processing', ship.status) && (
                                    <div className="text-green-400 text-sm font-semibold">✓ Completed</div>
                                  )}
                                </div>

                                {/* Separator */}
                                <div className={`ml-6 w-1 h-6 ${isStatusActive('shipped', ship.status) ? 'bg-green-600' : 'bg-gray-700'}`}></div>

                                {/* Shipped */}
                                <div className="flex gap-4 items-start pb-6">
                                  <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${isStatusActive('shipped', ship.status) ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-400'}`}>
                                    📦
                                  </div>
                                  <div className="flex-grow">
                                    <div className="font-semibold text-white">Shipped</div>
                                    <div className="text-sm text-gray-400">Package picked up and on the way</div>
                                    {ship.shipped_date && (
                                      <div className="text-xs text-gray-500 mt-1">📅 {new Date(ship.shipped_date).toLocaleString()}</div>
                                    )}
                                  </div>
                                  {isStatusActive('shipped', ship.status) && (
                                    <div className="text-green-400 text-sm font-semibold">✓ Completed</div>
                                  )}
                                </div>

                                {/* Separator */}
                                <div className={`ml-6 w-1 h-6 ${isStatusActive('arriving', ship.status) ? 'bg-green-600' : 'bg-gray-700'}`}></div>

                                {/* In Transit/Arriving */}
                                <div className="flex gap-4 items-start pb-6">
                                  <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${isStatusActive('arriving', ship.status) ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-400'}`}>
                                    🚚
                                  </div>
                                  <div className="flex-grow">
                                    <div className="font-semibold text-white">Out for Delivery</div>
                                    <div className="text-sm text-gray-400">Package is in transit to your location</div>
                                    {ship.status === 'delivered' ? (
                                      ship.delivered_date && (
                                        <div className="text-xs text-green-400 mt-1">📅 Delivered: {new Date(ship.delivered_date).toLocaleDateString()}</div>
                                      )
                                    ) : (
                                      ship.estimated_delivery && (
                                        <div className="text-xs text-blue-300 mt-1">📅 Expected: {new Date(ship.estimated_delivery).toLocaleDateString()}</div>
                                      )
                                    )}
                                  </div>
                                  {isStatusActive('arriving', ship.status) && (
                                    <div className="text-green-400 text-sm font-semibold">✓ Completed</div>
                                  )}
                                </div>

                                {/* Separator */}
                                <div className={`ml-6 w-1 h-6 ${isStatusActive('delivered', ship.status) ? 'bg-green-600' : 'bg-gray-700'}`}></div>

                                {/* Delivered */}
                                <div className="flex gap-4 items-start">
                                  <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${isStatusActive('delivered', ship.status) ? 'bg-green-600 text-white' : 'bg-gray-700 text-gray-400'}`}>
                                    ✅
                                  </div>
                                  <div className="flex-grow">
                                    <div className="font-semibold text-white">Delivered</div>
                                    <div className="text-sm text-gray-400">Package delivered to destination</div>
                                    {ship.delivered_date && (
                                      <div className="text-xs text-green-400 mt-1">📅 {new Date(ship.delivered_date).toLocaleString()}</div>
                                    )}
                                  </div>
                                  {isStatusActive('delivered', ship.status) && (
                                    <div className="text-green-400 text-sm font-semibold">✓ Completed</div>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Additional Notes */}
                            {ship.notes && (
                              <div className="bg-blue-900 bg-opacity-30 border border-blue-700 p-4 rounded-lg">
                                <div className="text-blue-300 font-semibold mb-2">📝 Additional Notes</div>
                                <p className="text-gray-200">{ship.notes}</p>
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <>
                          {/* Order Journey - Placeholder for orders without shipment */}
                          <div className="bg-gradient-to-r from-blue-900 to-blue-800 p-6 rounded-lg border border-blue-600">
                            <div className="text-blue-200 text-sm font-semibold mb-4">Expected Order Journey</div>
                            <div className="flex justify-between items-center gap-3 text-center">
                              {/* Processing */}
                              <div className="flex flex-col items-center flex-1">
                                <div className="text-3xl mb-2 opacity-50">🛒</div>
                                <div className="text-xs text-white font-semibold">Processing</div>
                              </div>

                              {/* Line */}
                              <div className="flex-1 h-1 rounded-full bg-blue-600"></div>

                              {/* Shipped */}
                              <div className="flex flex-col items-center flex-1">
                                <div className="text-3xl mb-2 opacity-50">📦</div>
                                <div className="text-xs text-white font-semibold">Shipped</div>
                              </div>

                              {/* Line */}
                              <div className="flex-1 h-1 rounded-full bg-blue-600"></div>

                              {/* Arriving */}
                              <div className="flex flex-col items-center flex-1">
                                <div className="text-3xl mb-2 opacity-50">🚚</div>
                                <div className="text-xs text-white font-semibold">Arriving</div>
                              </div>

                              {/* Line */}
                              <div className="flex-1 h-1 rounded-full bg-blue-600"></div>

                              {/* Delivered */}
                              <div className="flex flex-col items-center flex-1">
                                <div className="text-3xl mb-2 opacity-50">✅</div>
                                <div className="text-xs text-white font-semibold">Delivered</div>
                              </div>
                            </div>
                          </div>

                          <div className="bg-gray-800 p-8 rounded-lg text-center border border-gray-700">
                            <div className="text-4xl mb-4">📦</div>
                            <p className="text-gray-300 font-semibold mb-2">No shipment information available yet</p>
                            <p className="text-gray-400 text-sm">Your order is being processed. Tracking details will appear once it ships.</p>
                          </div>
                        </>
                      )}
                    </>
                  );
                })()}
              </div>
            )}

            {!shipment && !error && (
              <div className="bg-gray-800 p-8 rounded-lg text-center">
                <p className="text-gray-400">Enter a tracking number to view shipment status</p>
              </div>
            )}
          </div>
        )}

        {/* Orders Tab */}
        {activeTab === 'orders' && token && (
          <div className="bg-gray-800 p-6 rounded-lg">
            <p className="text-gray-400">View your delivery status in the <Link href="/orders" className="text-green-400 hover:underline">Orders</Link> page</p>
          </div>
        )}

        {!token && activeTab === 'orders' && (
          <div className="bg-gray-800 p-6 rounded-lg text-center">
            <p className="text-gray-400 mb-4">Please login to view your deliveries</p>
            <Link href="/login" className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition inline-block">
              Login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
