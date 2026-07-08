'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

function SubscriptionSuccessContent() {
  const searchParams = useSearchParams();
  const planId = searchParams.get('planId');

  const [plan, setPlan] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchActiveSubscription().then(() => setLoading(false));
    if (planId) {
      fetch(`/api/subscriptions/plans/${planId}`)
        .then(r => r.json())
        .then(data => { if (data?.data) setPlan(data.data); })
        .catch(() => {});
    }
  }, [planId]);

  const fetchActiveSubscription = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      if (!token) return;
      const res = await fetch('/api/subscriptions/my/active', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.data) setSubscription(data.data);
    } catch {}
  };

  const handleCancel = async () => {
    if (!confirm('Are you sure you want to cancel your subscription?')) return;
    try {
      const token = localStorage.getItem('auth_token');
      const res = await fetch(`/api/subscriptions/${subscription.id}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        alert('Subscription cancelled.');
        fetchActiveSubscription();
      }
    } catch {}
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  // Use plan data from dedicated fetch, or fall back to joined fields on subscription
  const planName = plan?.name || subscription?.plan_name;
  const planPrice = plan?.price ?? subscription?.price;
  const planBillingCycle = plan?.billing_cycle || subscription?.billing_cycle;
  const planDiscount = plan?.discount_percentage ?? subscription?.discount_percentage;
  const planTrialDays = plan?.trial_days ?? 0;
  const planDescription = plan?.description;
  const planFeatures = plan?.features;

  const billingLabel = planBillingCycle === 'yearly' ? '/year' : planBillingCycle === 'quarterly' ? '/quarter' : '/month';
  const nextBilling = subscription?.next_billing_date
    ? new Date(subscription.next_billing_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : '—';
  const startDate = (subscription?.started_at || subscription?.start_date)
    ? new Date(subscription.started_at || subscription.start_date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-4xl mx-auto">

        {/* Success Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-green-100 rounded-full mb-4">
            <span className="text-4xl">⭐</span>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Your Subscription</h1>
          <p className="text-gray-500 mt-2">
            You are on the <span className="font-semibold text-indigo-600">{planName || 'Premium'}</span> plan. Your benefits are active.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">

          {/* Plan Card */}
          <div className="lg:col-span-1 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-2xl p-6 text-white">
            <p className="text-indigo-200 text-xs font-semibold uppercase tracking-widest mb-2">Active Plan</p>
            <p className="text-2xl font-bold mb-1">{planName || '—'}</p>
            <p className="text-3xl font-bold mb-1">${planPrice}<span className="text-base font-normal opacity-75">{billingLabel}</span></p>
            {planDescription && <p className="text-indigo-200 text-sm mt-3">{planDescription}</p>}
            {planTrialDays > 0 && (
              <div className="mt-4 bg-white/20 rounded-xl px-3 py-2 text-sm font-semibold">
                ✓ {planTrialDays}-day free trial active
              </div>
            )}
          </div>

          {/* Stats */}
          <div className="lg:col-span-2 grid grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Status</p>
              <p className="text-xl font-bold text-green-600 capitalize">
                {subscription?.status || 'Active'}
              </p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Member Since</p>
              <p className="text-sm font-bold text-gray-900">{startDate}</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Next Billing</p>
              <p className="text-sm font-bold text-gray-900">{nextBilling}</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <p className="text-xs text-gray-500 font-medium uppercase tracking-wide mb-1">Order Discount</p>
              <p className="text-xl font-bold text-indigo-600">
                {planDiscount > 0 ? `${planDiscount}%` : '—'}
              </p>
            </div>
          </div>
        </div>

        {/* Benefits Breakdown */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mb-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Your Active Benefits</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex items-start gap-3 p-4 bg-indigo-50 rounded-xl">
              <span className="text-2xl">🚚</span>
              <div>
                <p className="font-semibold text-gray-900 text-sm">Free Shipping</p>
                <p className="text-xs text-gray-500 mt-0.5">On every order you place</p>
              </div>
            </div>
            {planDiscount > 0 && (
              <div className="flex items-start gap-3 p-4 bg-yellow-50 rounded-xl">
                <span className="text-2xl">🏷️</span>
                <div>
                  <p className="font-semibold text-gray-900 text-sm">{planDiscount}% Off Orders</p>
                  <p className="text-xs text-gray-500 mt-0.5">Applied automatically at checkout</p>
                </div>
              </div>
            )}
            <div className="flex items-start gap-3 p-4 bg-purple-50 rounded-xl">
              <span className="text-2xl">🎯</span>
              <div>
                <p className="font-semibold text-gray-900 text-sm">Early Sale Access</p>
                <p className="text-xs text-gray-500 mt-0.5">First to know about new deals</p>
              </div>
            </div>
          </div>

          {planFeatures && Array.isArray(planFeatures) && planFeatures.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <p className="text-sm font-semibold text-gray-700 mb-3">All plan features:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {planFeatures.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm text-gray-700">
                    <span className="text-indigo-500 font-bold">✓</span> {f}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div>
            <p className="text-sm font-semibold text-gray-900">Manage your subscription</p>
            <p className="text-xs text-gray-500 mt-0.5">You can change or cancel at any time</p>
          </div>
          <div className="flex gap-3">
            <Link
              href="/products"
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-sm transition-colors"
            >
              Start Shopping →
            </Link>
            <Link
              href="/subscriptions?change=1"
              className="px-6 py-2.5 border border-gray-200 text-gray-700 hover:bg-gray-50 font-semibold rounded-xl text-sm transition-colors"
            >
              Change Plan
            </Link>
            {subscription && (
              <button
                onClick={handleCancel}
                className="px-6 py-2.5 border border-red-200 text-red-600 hover:bg-red-50 font-semibold rounded-xl text-sm transition-colors"
              >
                Cancel
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

export default function SubscriptionSuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    }>
      <SubscriptionSuccessContent />
    </Suspense>
  );
}
