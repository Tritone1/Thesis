'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function RedeemGiftCard() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [giftCardInfo, setGiftCardInfo] = useState(null);
  const [checking, setChecking] = useState(false);

  const formatCode = (value) => {
    return value.replace(/[^a-zA-Z0-9-]/g, '').toUpperCase();
  };

  const handleCodeChange = (e) => {
    const formatted = formatCode(e.target.value);
    setCode(formatted);
    setGiftCardInfo(null);
    setError('');
  };

  const checkBalance = async () => {
    if (!code || code.length < 5) {
      setError('Please enter a valid gift card code');
      return;
    }

    setChecking(true);
    setError('');

    try {
      const response = await fetch(`/api/gift-cards/balance/${code}`);
      
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Gift card not found');
      }

      const data = await response.json();
      setGiftCardInfo(data.data || data);
    } catch (err) {
      setError(err.message);
      setGiftCardInfo(null);
    } finally {
      setChecking(false);
    }
  };

  const handleRedeem = async () => {
    if (!code || !giftCardInfo) {
      setError('Please check your gift card balance first');
      return;
    }

    try {
      // Check if user is authenticated
      const token = localStorage.getItem('token');
      if (!token) {
        // Store code for after login
        sessionStorage.setItem('giftCardCode', code);
        router.push('/login?redirect=checkout');
        return;
      }

      // Redirect to checkout with gift card code
      sessionStorage.setItem('giftCardCode', code);
      router.push('/checkout');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">Redeem Gift Card</h1>
          <p className="text-gray-600">Enter your gift card code to check balance and redeem</p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-lg shadow-lg p-8">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700 font-semibold">{error}</p>
            </div>
          )}

          {/* Code Input Section */}
          <div className="mb-8">
            <label className="block text-sm font-semibold text-gray-700 mb-3">
              Gift Card Code
            </label>
            <div className="flex gap-3">
              <input
                type="text"
                value={code}
                onChange={handleCodeChange}
                placeholder="GC-XXXXXX-XXXXXXXX"
                maxLength="25"
                className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 font-mono text-center text-lg tracking-widest"
              />
              <button
                onClick={checkBalance}
                disabled={checking || code.length < 5}
                className={`px-6 py-3 rounded-lg font-semibold text-white transition ${
                  checking || code.length < 5
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {checking ? 'Checking...' : 'Check'}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Enter your gift card code (e.g. GC-XXXXXX-XXXXXXXX)
            </p>
          </div>

          {/* Gift Card Info Display */}
          {giftCardInfo && !error && (
            <div className="mb-8 bg-gradient-to-br from-amber-50 to-yellow-50 rounded-lg p-6 border-2 border-amber-200">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Current Balance</p>
                  <p className="text-3xl font-bold text-amber-600">
                    ${giftCardInfo.balance?.toFixed(2) || '0.00'}
                  </p>
                </div>

                {giftCardInfo.initialBalance && (
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Original Amount</p>
                    <p className="text-xl font-semibold text-gray-700">
                      ${giftCardInfo.initialBalance?.toFixed(2)}
                    </p>
                  </div>
                )}
              </div>

              {giftCardInfo.expiresAt && (
                <div className="mt-4 pt-4 border-t border-amber-300">
                  <p className="text-sm text-gray-600">Expires on</p>
                  <p className="text-lg font-semibold text-gray-800">
                    {new Date(giftCardInfo.expiresAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </p>
                </div>
              )}

              {giftCardInfo.status === 'expired' && (
                <div className="mt-4 pt-4 border-t border-red-300 bg-red-50 rounded p-3">
                  <p className="text-red-700 font-semibold">⚠️ This gift card has expired</p>
                </div>
              )}

              {giftCardInfo.status === 'fully_redeemed' && (
                <div className="mt-4 pt-4 border-t border-blue-300 bg-blue-50 rounded p-3">
                  <p className="text-blue-700 font-semibold">ℹ️ This gift card has been fully redeemed</p>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          {giftCardInfo && giftCardInfo.status !== 'expired' && giftCardInfo.status !== 'fully_redeemed' && (
            <div className="space-y-3">
              <button
                onClick={handleRedeem}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold py-3 rounded-lg transition"
              >
                Proceed to Checkout
              </button>
              <button
                onClick={() => {
                  setCode('');
                  setGiftCardInfo(null);
                  setError('');
                }}
                className="w-full bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold py-3 rounded-lg transition"
              >
                Clear
              </button>
            </div>
          )}

          {/* Info Sections */}
          <div className="mt-8 space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="font-semibold text-blue-900 mb-2">💡 How to Use Your Gift Card</h3>
              <ol className="text-sm text-blue-800 space-y-2 list-decimal list-inside">
                <li>Enter your gift card code above</li>
                <li>Click "Check" to verify and see your balance</li>
                <li>Click "Proceed to Checkout" when ready</li>
                <li>Enter the code again at checkout to apply</li>
                <li>Your balance will be deducted from the order total</li>
              </ol>
            </div>

            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <h3 className="font-semibold text-green-900 mb-2">✓ Gift Card Benefits</h3>
              <ul className="text-sm text-green-800 space-y-1 list-disc list-inside">
                <li>Use on any products in our store</li>
                <li>No expiration date (or check above for expiry)</li>
                <li>Combine with eligible promotions</li>
                <li>Check balance anytime before purchase</li>
                <li>Can split across multiple orders</li>
              </ul>
            </div>

            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
              <h3 className="font-semibold text-orange-900 mb-2">❓ Lost Your Code?</h3>
              <p className="text-sm text-orange-800 mb-3">
                Check your email for the gift card message or contact our support team.
              </p>
              <button
                onClick={() => router.push('/contact')}
                className="text-orange-700 hover:text-orange-900 font-semibold underline"
              >
                Contact Support →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
