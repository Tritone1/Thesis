'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import SubscriptionPlans from '../../components/SubscriptionPlans';

function SubscriptionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isChanging = searchParams.get('change') === '1';
  const [hasSubscription, setHasSubscription] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) return;
    fetch('/api/subscriptions/my/active', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(data => {
        if (data.data) {
          if (!isChanging) {
            router.replace('/subscriptions/success');
          } else {
            setHasSubscription(true);
          }
        }
      })
      .catch(() => {});
  }, [isChanging]);

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Premium Subscription Plans
          </h1>
          <p className="text-xl text-gray-600">
            {isChanging ? 'Select a new plan to switch to' : 'Choose the perfect plan for your needs'}
          </p>
        </div>

        <SubscriptionPlans />

        {hasSubscription && (
          <div className="text-center mt-12">
            <button
              onClick={() => router.push('/subscriptions/success')}
              className="px-8 py-3 border border-gray-300 text-gray-600 hover:bg-gray-50 font-semibold rounded-xl text-sm transition-colors"
            >
              ← Keep my current plan
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function SubscriptionsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    }>
      <SubscriptionsContent />
    </Suspense>
  );
}
