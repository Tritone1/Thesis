'use client';

import { useState, useEffect } from 'react';
import { Check, X } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function SubscriptionPlans({ onSubscriptionCreated }) {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedPlan, setSelectedPlan] = useState(null);
  const router = useRouter();

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/subscriptions/plans');
      if (!response.ok) throw new Error('Failed to fetch plans');
      
      const data = await response.json();
      setPlans(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleChoosePlan = (plan) => {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      sessionStorage.setItem('pendingSubscriptionPlanId', plan.id);
      router.push('/login?redirect=/subscriptions/checkout');
      return;
    }
    router.push(`/subscriptions/checkout?planId=${plan.id}`);
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <p className="text-red-700">Error loading plans: {error}</p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {plans.map((plan, index) => (
          <div
            key={plan.id}
            className={`rounded-lg border-2 p-6 transition-all cursor-pointer ${
              selectedPlan?.id === plan.id
                ? 'border-blue-600 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            } ${index === 1 ? 'md:scale-105 shadow-lg' : ''}`}
            onClick={() => setSelectedPlan(plan)}
          >
            {index === 1 && (
              <div className="mb-4">
                <span className="inline-block bg-blue-600 text-white px-3 py-1 rounded-full text-sm font-semibold">
                  Most Popular
                </span>
              </div>
            )}

            <h3 className="text-2xl font-bold text-gray-900 mb-2">{plan.name}</h3>
            <div className="mb-4">
              <span className="text-4xl font-bold text-gray-900">${plan.price}</span>
              <span className="text-gray-600 ml-2">
                /{plan.billing_cycle === 'yearly' ? 'year' : plan.billing_cycle === 'quarterly' ? 'quarter' : 'month'}
              </span>
            </div>

            {plan.description && (
              <p className="text-gray-600 mb-4 text-sm">{plan.description}</p>
            )}

            {plan.trial_days && plan.trial_days > 0 && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-2 mb-4 text-sm text-green-700">
                ✓ Free {plan.trial_days}-day trial
              </div>
            )}

            {plan.discount_percentage && plan.discount_percentage > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-2 mb-4 text-sm text-yellow-700">
                🎉 {plan.discount_percentage}% discount on orders
              </div>
            )}

            <button
              onClick={() => handleChoosePlan(plan)}
              className={`w-full py-3 rounded-lg font-semibold transition-colors mb-6 ${
                selectedPlan?.id === plan.id
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
              }`}
            >
              Choose Plan
            </button>

            {plan.features && Array.isArray(plan.features) && (
              <div className="space-y-3">
                {plan.features.map((feature, idx) => (
                  <div key={idx} className="flex items-start gap-3">
                    <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <span className="text-gray-700">{feature}</span>
                  </div>
                ))}
              </div>
            )}
            {plan.features && !Array.isArray(plan.features) && typeof plan.features === 'object' && (
              <div className="space-y-3">
                {Object.entries(plan.features).map(([key, value]) => (
                  <div key={key} className="flex items-start gap-3">
                    {value ? (
                      <Check className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                    ) : (
                      <X className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" />
                    )}
                    <span className={value ? 'text-gray-700' : 'text-gray-400'}>
                      {key.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {plan.max_orders && (
              <div className="mt-4 pt-4 border-t text-sm text-gray-600">
                Up to {plan.max_orders} orders per billing cycle
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
