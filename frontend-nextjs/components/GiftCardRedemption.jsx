'use client';

import { useState, useEffect } from 'react';

export function GiftCardRedemption({ onApply, onRemove, appliedCard }) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [giftCardInfo, setGiftCardInfo] = useState(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    // Check if code was passed from session
    const sessionCode = sessionStorage.getItem('giftCardCode');
    if (sessionCode && !code) {
      setCode(sessionCode);
      checkBalance(sessionCode);
      sessionStorage.removeItem('giftCardCode');
    }
  }, []);

  const formatCode = (value) => {
    return value.replace(/[^a-zA-Z0-9-]/g, '').toUpperCase();
  };

  const handleCodeChange = (e) => {
    const formatted = formatCode(e.target.value);
    setCode(formatted);
    setGiftCardInfo(null);
    setError('');
  };

  const checkBalance = async (codeToCheck) => {
    const checkCode = codeToCheck || code;
    if (!checkCode || checkCode.length < 5) {
      setError('Please enter a valid gift card code');
      return;
    }

    setChecking(true);
    setError('');

    try {
      const response = await fetch(`/api/gift-cards/balance/${checkCode}`);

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

  const handleApply = () => {
    if (!code || !giftCardInfo) {
      setError('Please check your gift card balance first');
      return;
    }

    if (giftCardInfo.status === 'expired') {
      setError('This gift card has expired');
      return;
    }

    if (giftCardInfo.status === 'fully_redeemed') {
      setError('This gift card has been fully redeemed');
      return;
    }

    if (giftCardInfo.balance <= 0) {
      setError('This gift card has no balance');
      return;
    }

    // Apply the gift card
    onApply({
      code: code,
      balance: Number(giftCardInfo.balance),
      initialBalance: Number(giftCardInfo.initialBalance || giftCardInfo.balance)
    });

    // Reset form
    setCode('');
    setGiftCardInfo(null);
  };

  if (appliedCard) {
    return (
      <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-lg p-6">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h3 className="font-bold text-green-900 flex items-center gap-2">
              ✓ Gift Card Applied
            </h3>
            <p className="text-sm text-green-700 mt-1">Code: {appliedCard.code}</p>
          </div>
          <button
            onClick={onRemove}
            className="text-red-600 hover:text-red-800 font-semibold text-sm"
          >
            Remove
          </button>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-green-700 font-semibold">Discount:</span>
          <span className="text-xl font-bold text-green-600">
            -${Number(appliedCard.balance).toFixed(2)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-300 rounded-lg p-6">
      <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
        🎁 Have a Gift Card?
      </h3>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded">
          <p className="text-red-700 text-sm font-semibold">{error}</p>
        </div>
      )}

      <div className="space-y-4">
        {/* Code Input */}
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
            onClick={() => checkBalance()}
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

        {/* Gift Card Info Display */}
        {giftCardInfo && !error && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            <div className="flex justify-between items-center mb-3">
              <div>
                <p className="text-sm text-gray-600">Available Balance</p>
                <p className="text-2xl font-bold text-amber-600">
                  ${Number(giftCardInfo.balance)?.toFixed(2) || '0.00'}
                </p>
              </div>
              <button
                onClick={handleApply}
                className="bg-green-600 hover:bg-green-700 text-white font-semibold py-2 px-6 rounded-lg transition"
              >
                Apply
              </button>
            </div>

            {(giftCardInfo.expiresAt || giftCardInfo.expiration) && (
              <p className="text-xs text-gray-600">
                Expires: {new Date(giftCardInfo.expiresAt || giftCardInfo.expiration).toLocaleDateString()}
              </p>
            )}
          </div>
        )}

        {/* Info */}
        <p className="text-xs text-gray-500">
          Enter your gift card code to check balance and apply to your order.
        </p>
      </div>
    </div>
  );
}
