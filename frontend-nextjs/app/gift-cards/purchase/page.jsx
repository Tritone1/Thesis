'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function PurchaseGiftCard() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    amount: 50,
    recipientEmail: '',
    recipientName: '',
    message: '',
    expiryDays: 365,
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'amount' || name === 'expiryDays' ? parseInt(value) : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (!isAuthenticated) {
        router.push('/login');
        return;
      }

      if (!formData.recipientEmail || !formData.recipientName) {
        setError('Please fill in all required fields');
        setLoading(false);
        return;
      }

      // Validate email
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.recipientEmail)) {
        setError('Please enter a valid email address');
        setLoading(false);
        return;
      }

      if (formData.amount < 10 || formData.amount > 5000) {
        setError('Gift card amount must be between $10 and $5000');
        setLoading(false);
        return;
      }

      const response = await fetch('/api/gift-cards/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          amount: formData.amount,
          recipientEmail: formData.recipientEmail,
          recipientName: formData.recipientName,
          message: formData.message || null,
          expiryDays: formData.expiryDays
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to create gift card');
      }

      setSuccess('Gift card purchased successfully! Recipient will receive an email shortly.');
      
      // Redirect to confirmation after 2 seconds
      setTimeout(() => {
        router.push('/dashboard/gift-cards');
      }, 2000);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md w-full text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Sign In Required</h2>
          <p className="text-gray-600 mb-6">You need to be logged in to purchase a gift card.</p>
          <button
            onClick={() => router.push('/login')}
            className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold py-3 rounded-lg transition"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">Gift Card</h1>
          <p className="text-gray-600">Give the gift of coffee to someone special</p>
        </div>

        {/* Form */}
        <div className="bg-white rounded-lg shadow-lg p-8">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700 font-semibold">{error}</p>
            </div>
          )}

          {success && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-700 font-semibold">{success}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Amount Selection */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Gift Card Amount *
              </label>
              <div className="grid grid-cols-3 gap-3 mb-4">
                {[10, 25, 50].map(amt => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, amount: amt }))}
                    className={`py-3 px-4 rounded-lg border-2 font-semibold transition ${
                      formData.amount === amt
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-white border-gray-300 text-gray-700 hover:border-amber-400'
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3 mb-4">
                {[100, 250, 500].map(amt => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, amount: amt }))}
                    className={`py-3 px-4 rounded-lg border-2 font-semibold transition ${
                      formData.amount === amt
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-white border-gray-300 text-gray-700 hover:border-amber-400'
                    }`}
                  >
                    ${amt}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min="10"
                max="5000"
                step="5"
                value={formData.amount}
                onChange={handleChange}
                name="amount"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                placeholder="Or enter custom amount ($10-$5000)"
              />
            </div>

            {/* Recipient Name */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Recipient Name *
              </label>
              <input
                type="text"
                name="recipientName"
                value={formData.recipientName}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                placeholder="Enter recipient's name"
                required
              />
            </div>

            {/* Recipient Email */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Recipient Email *
              </label>
              <input
                type="email"
                name="recipientEmail"
                value={formData.recipientEmail}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                placeholder="recipient@example.com"
                required
              />
            </div>

            {/* Message */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Personal Message (Optional)
              </label>
              <textarea
                name="message"
                value={formData.message}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 resize-none"
                placeholder="Add a personal message..."
                rows="4"
                maxLength="500"
              />
              <p className="text-xs text-gray-500 mt-1">
                {formData.message.length}/500 characters
              </p>
            </div>

            {/* Expiry Date */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Expiry Period
              </label>
              <select
                name="expiryDays"
                value={formData.expiryDays}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
              >
                <option value={30}>1 Month</option>
                <option value={90}>3 Months</option>
                <option value={180}>6 Months</option>
                <option value={365}>1 Year</option>
                <option value={1095}>3 Years</option>
                <option value={3650}>10 Years</option>
              </select>
            </div>

            {/* Summary */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <h3 className="font-semibold text-gray-800 mb-3">Order Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-700">Gift Card Amount:</span>
                  <span className="font-semibold text-amber-600">${formData.amount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-700">Processing Fee:</span>
                  <span className="font-semibold text-gray-700">$0.00</span>
                </div>
                <div className="border-t border-amber-300 pt-2 flex justify-between">
                  <span className="font-semibold text-gray-800">Total:</span>
                  <span className="font-bold text-amber-600 text-lg">${formData.amount.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className={`w-full py-3 px-4 rounded-lg font-semibold text-white transition ${
                loading
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {loading ? 'Processing...' : 'Proceed to Checkout'}
            </button>

            {/* Info Box */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="font-semibold text-blue-900 mb-2">ℹ️ Gift Card Information</h4>
              <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                <li>Gift cards are sent via email to the recipient</li>
                <li>No shipping fees - instant digital delivery</li>
                <li>Recipient can use the code at checkout</li>
                <li>Gift cards do not expire (unless specified)</li>
                <li>Non-refundable after purchase</li>
              </ul>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
