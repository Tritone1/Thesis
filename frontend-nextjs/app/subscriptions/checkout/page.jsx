'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

function SubscriptionCheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const planId = searchParams.get('planId');

  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [payment, setPayment] = useState({ cardName: '', cardNumber: '', expiry: '', cvv: '' });

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      if (planId) sessionStorage.setItem('pendingSubscriptionPlanId', planId);
      router.push('/login?redirect=/subscriptions/checkout' + (planId ? `?planId=${planId}` : ''));
      return;
    }
    if (!planId) {
      router.push('/subscriptions');
      return;
    }
    fetchPlan();
  }, [planId]);

  const fetchPlan = async () => {
    try {
      const res = await fetch(`/api/subscriptions/plans/${planId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Plan not found');
      setPlan(data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!payment.cardName || payment.cardNumber.length < 12 || !payment.expiry || payment.cvv.length < 3) {
      setError('Please fill in all payment details.');
      return;
    }

    setProcessing(true);
    setError('');

    try {
      const token = localStorage.getItem('auth_token');
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ planId, startTrial: true }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || 'Failed to create subscription');
        setProcessing(false);
        return;
      }

      router.push(`/subscriptions/success?planId=${planId}`);
    } catch (err) {
      setError('Error: ' + err.message);
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const billingLabel = plan?.billing_cycle === 'yearly' ? '/year' : plan?.billing_cycle === 'quarterly' ? '/quarter' : '/month';

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <Link href="/subscriptions" className="text-sm text-indigo-600 hover:underline">← Back to plans</Link>
          <h1 className="text-3xl font-bold text-gray-900 mt-3">Complete Your Subscription</h1>
          <p className="text-gray-500 mt-1">Demo mode — no real charge will be made.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Payment Form */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
              <h2 className="text-lg font-bold text-gray-900 mb-6">💳 Payment Details</h2>

              {/* Virtual Card Preview */}
              <div className="bg-gradient-to-br from-indigo-700 to-purple-700 rounded-2xl p-6 mb-8 text-white">
                <p className="text-xs text-indigo-200 mb-4 uppercase tracking-widest">Virtual Card</p>
                <p className="text-xl font-mono tracking-widest mb-4">
                  {payment.cardNumber
                    ? payment.cardNumber.replace(/(\d{4})/g, '$1 ').trim()
                    : '•••• •••• •••• ••••'}
                </p>
                <div className="flex justify-between text-sm">
                  <span>{payment.cardName || 'YOUR NAME'}</span>
                  <span>{payment.expiry || 'MM/YY'}</span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Cardholder Name *</label>
                  <input
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    value={payment.cardName}
                    placeholder="John Doe"
                    onChange={e => setPayment(p => ({ ...p, cardName: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Card Number *</label>
                  <input
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    value={payment.cardNumber}
                    placeholder="1234 5678 9012 3456"
                    maxLength={16}
                    onChange={e => setPayment(p => ({ ...p, cardNumber: e.target.value.replace(/\D/g, '').slice(0, 16) }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Expiry *</label>
                    <input
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      value={payment.expiry}
                      placeholder="MM/YY"
                      maxLength={5}
                      onChange={e => {
                        let v = e.target.value.replace(/\D/g, '').slice(0, 4);
                        if (v.length >= 3) v = v.slice(0, 2) + '/' + v.slice(2);
                        setPayment(p => ({ ...p, expiry: v }));
                      }}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">CVV *</label>
                    <input
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      value={payment.cvv}
                      placeholder="•••"
                      maxLength={3}
                      onChange={e => setPayment(p => ({ ...p, cvv: e.target.value.replace(/\D/g, '').slice(0, 3) }))}
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                    <p className="text-sm text-red-700">{error}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={processing}
                  className="w-full mt-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-bold py-3.5 rounded-xl transition-colors"
                >
                  {processing ? '⏳ Processing...' : `🎉 Subscribe — $${plan?.price}${billingLabel}`}
                </button>
              </form>
            </div>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sticky top-6">
              <h2 className="text-lg font-bold text-gray-900 mb-4">Order Summary</h2>

              <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl p-4 mb-4">
                <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide mb-1">{plan?.name} Plan</p>
                <p className="text-3xl font-bold text-gray-900">${plan?.price}<span className="text-base font-normal text-gray-500">{billingLabel}</span></p>
                {plan?.description && <p className="text-sm text-gray-600 mt-1">{plan.description}</p>}
              </div>

              {plan?.trial_days > 0 && (
                <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-xl mb-3">
                  <span className="text-green-600">✓</span>
                  <span className="text-sm text-green-700 font-medium">Free {plan.trial_days}-day trial included</span>
                </div>
              )}

              {plan?.discount_percentage > 0 && (
                <div className="flex items-center gap-2 p-3 bg-yellow-50 border border-yellow-200 rounded-xl mb-3">
                  <span>🎉</span>
                  <span className="text-sm text-yellow-700 font-medium">{plan.discount_percentage}% discount on all orders</span>
                </div>
              )}

              {plan?.features && Array.isArray(plan.features) && (
                <div className="mt-4 border-t border-gray-100 pt-4 space-y-2">
                  {plan.features.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm text-gray-700">
                      <span className="text-indigo-500">✓</span> {f}
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 border-t border-gray-100 pt-4">
                <div className="flex justify-between text-sm text-gray-600 mb-1">
                  <span>Subtotal</span>
                  <span>${plan?.price}{billingLabel}</span>
                </div>
                <div className="flex justify-between font-bold text-gray-900 mt-2 pt-2 border-t border-gray-100">
                  <span>Total today</span>
                  <span>{plan?.trial_days > 0 ? '$0.00 (trial)' : `$${plan?.price}`}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SubscriptionCheckoutPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    }>
      <SubscriptionCheckoutContent />
    </Suspense>
  );
}
