'use client';

import { useState } from 'react';
import Link from 'next/link';

const STATUS_COLORS = {
    pending: 'bg-yellow-50 text-yellow-700 border-yellow-200',
    processing: 'bg-blue-50 text-blue-700 border-blue-200',
    shipped: 'bg-purple-50 text-purple-700 border-purple-200',
    delivered: 'bg-green-50 text-green-700 border-green-200',
    completed: 'bg-green-50 text-green-700 border-green-200',
    cancelled: 'bg-red-50 text-red-700 border-red-200',
    refunded: 'bg-orange-50 text-orange-700 border-orange-200',
};

export default function TrackPage() {
    const [searchInput, setSearchInput] = useState('');
    const [trackingData, setTrackingData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSearch = async (e) => {
        e.preventDefault();
        
        if (!searchInput.trim()) {
            setError('Please enter an order number or tracking number');
            return;
        }

        setLoading(true);
        setError('');
        setTrackingData(null);

        try {
            // Try to fetch order by order ID or tracking number
            const response = await fetch(`/api/tracking/public/track?q=${encodeURIComponent(searchInput.trim())}`);
            const data = await response.json();

            if (data.success && data.data) {
                setTrackingData(data.data);
            } else {
                setError(data.message || 'Order not found. Please check your order number or tracking number.');
            }
        } catch (err) {
            setError('Error searching for order. Please try again.');
            console.error('Track error:', err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-4xl mx-auto px-4 py-12">
                <h1 className="text-4xl font-bold text-gray-900 mb-2">Track Your Order</h1>
                <p className="text-gray-600 mb-8">Enter your order number or tracking number to see the status</p>

                {/* Search Form */}
                <div className="bg-white rounded-lg shadow-md p-8 mb-8">
                    <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-4">
                        <input
                            type="text"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Enter order number or tracking number"
                            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-700"
                        />
                        <button
                            type="submit"
                            disabled={loading}
                            className="px-8 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400"
                        >
                            {loading ? 'Searching...' : 'Track'}
                        </button>
                    </form>

                    {error && (
                        <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                            <p className="text-red-700 font-medium">{error}</p>
                        </div>
                    )}
                </div>

                {/* Tracking Results */}
                {trackingData && (
                    <div className="bg-white rounded-lg shadow-md p-8 space-y-6">
                        {/* Order Header */}
                        <div className="border-b border-gray-200 pb-6">
                            <h2 className="text-2xl font-bold text-gray-900 mb-4">Order Details</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <p className="text-gray-600 text-sm font-medium">Order Number</p>
                                    <p className="text-gray-900 font-bold text-lg">{trackingData.id}</p>
                                </div>
                                <div>
                                    <p className="text-gray-600 text-sm font-medium">Order Date</p>
                                    <p className="text-gray-900 font-bold text-lg">
                                        {new Date(trackingData.created_at).toLocaleDateString()}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-gray-600 text-sm font-medium">Order Status</p>
                                    <div className={`inline-block px-3 py-1 rounded-full text-sm font-semibold border ${STATUS_COLORS[trackingData.status] || 'bg-gray-50 text-gray-700 border-gray-200'}`}>
                                        {trackingData.status?.charAt(0).toUpperCase() + trackingData.status?.slice(1)}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Tracking Timeline */}
                        <div>
                            <h3 className="text-xl font-bold text-gray-900 mb-6">Tracking History</h3>
                            <div className="space-y-4">
                                {/* Pending */}
                                <div className="flex items-start">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white mr-4 ${['pending', 'processing', 'shipped', 'delivered', 'completed'].includes(trackingData.status) ? 'bg-blue-600' : 'bg-gray-300'}`}>
                                        ✓
                                    </div>
                                    <div>
                                        <p className="font-semibold text-gray-900">Order Placed</p>
                                        <p className="text-sm text-gray-600">{new Date(trackingData.created_at).toLocaleString()}</p>
                                    </div>
                                </div>

                                {/* Processing */}
                                <div className="flex items-start">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white mr-4 ${['processing', 'shipped', 'delivered', 'completed'].includes(trackingData.status) ? 'bg-blue-600' : 'bg-gray-300'}`}>
                                        ✓
                                    </div>
                                    <div>
                                        <p className="font-semibold text-gray-900">Processing</p>
                                        <p className="text-sm text-gray-600">Your order is being prepared</p>
                                    </div>
                                </div>

                                {/* Shipped */}
                                <div className="flex items-start">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white mr-4 ${['shipped', 'delivered', 'completed'].includes(trackingData.status) ? 'bg-blue-600' : 'bg-gray-300'}`}>
                                        ✓
                                    </div>
                                    <div>
                                        <p className="font-semibold text-gray-900">Shipped</p>
                                        <p className="text-sm text-gray-600">Your order is on its way</p>
                                        {trackingData.tracking_number && (
                                            <p className="text-sm text-blue-600 font-mono mt-1">Tracking: {trackingData.tracking_number}</p>
                                        )}
                                    </div>
                                </div>

                                {/* Delivered */}
                                <div className="flex items-start">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white mr-4 ${['delivered', 'completed'].includes(trackingData.status) ? 'bg-green-600' : 'bg-gray-300'}`}>
                                        ✓
                                    </div>
                                    <div>
                                        <p className="font-semibold text-gray-900">Delivered</p>
                                        <p className="text-sm text-gray-600">
                                            Estimated: {new Date(trackingData.estimated_delivery_date).toLocaleDateString()}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Order Items */}
                        {trackingData.items && trackingData.items.length > 0 && (
                            <div className="border-t border-gray-200 pt-6">
                                <h3 className="text-xl font-bold text-gray-900 mb-4">Items in Order</h3>
                                <div className="space-y-3">
                                    {trackingData.items.map((item, idx) => (
                                        <div key={idx} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                                            <div>
                                                <p className="font-semibold text-gray-900">{item.product_name}</p>
                                                <p className="text-sm text-gray-600">Quantity: {item.quantity}</p>
                                            </div>
                                            <p className="font-bold text-gray-900">${item.price}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Order Total */}
                        <div className="border-t border-gray-200 pt-6 flex justify-end">
                            <div className="text-right">
                                <p className="text-gray-600 mb-2">Total Amount</p>
                                <p className="text-3xl font-bold text-gray-900">${trackingData.total_amount}</p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Additional Info */}
                {!trackingData && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
                        <h3 className="font-bold text-blue-900 mb-2">How to find your tracking information:</h3>
                        <ul className="list-disc list-inside text-blue-900 space-y-1 text-sm">
                            <li>Check your email confirmation for the order number</li>
                            <li>Look for the tracking number in shipping notifications</li>
                            <li>Enter either the order number or tracking number above to track your package</li>
                        </ul>
                    </div>
                )}
            </div>
        </div>
    );
}
