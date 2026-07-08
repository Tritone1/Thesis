'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Calendar, AlertCircle, CheckCircle, PauseCircle, PlayCircle, Trash2 } from 'lucide-react';

export default function SubscriptionManager() {
  const [subscription, setSubscription] = useState(null);
  const [billingHistory, setBillingHistory] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [showChangePlanModal, setShowChangePlanModal] = useState(false);
  const [selectedNewPlan, setSelectedNewPlan] = useState(null);
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');

      // Fetch active subscription
      const subRes = await fetch('/api/subscriptions/my/active', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (subRes.ok) {
        const subData = await subRes.json();
        setSubscription(subData.data);

        // Fetch billing history
        if (subData.data?.id) {
          const histRes = await fetch(`/api/subscriptions/${subData.data.id}/billing-history`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });

          if (histRes.ok) {
            const histData = await histRes.json();
            setBillingHistory(histData.data || []);
          }
        }
      }

      // Fetch plans for upgrade/downgrade
      const plansRes = await fetch('/api/subscriptions/plans');
      if (plansRes.ok) {
        const plansData = await plansRes.json();
        setPlans(plansData.data || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePauseSubscription = async () => {
    if (!window.confirm('Pause your subscription? You can resume it anytime.')) return;

    try {
      setActionLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/subscriptions/${subscription.id}/pause`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Failed to pause subscription');

      await fetchData();
      alert('Subscription paused successfully');
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleResumeSubscription = async () => {
    try {
      setActionLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/subscriptions/${subscription.id}/resume`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Failed to resume subscription');

      await fetchData();
      alert('Subscription resumed successfully');
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelSubscription = async () => {
    if (!window.confirm('Cancel your subscription? You will lose all membership benefits.')) return;

    try {
      setActionLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/subscriptions/${subscription.id}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ cancelAtPeriodEnd: false })
      });

      if (!response.ok) throw new Error('Failed to cancel subscription');

      router.push('/subscriptions/cancelled');
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handlePayNow = async () => {
    if (!window.confirm('Pay outstanding subscription bill now?')) return;

    try {
      setActionLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/subscriptions/${subscription.id}/pay`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to process payment');
      }

      await fetchData();
      alert('Payment recorded successfully');
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleChangePlan = async () => {
    if (!selectedNewPlan) {
      alert('Please select a plan');
      return;
    }

    try {
      setActionLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/subscriptions/${subscription.id}/change-plan`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ newPlanId: selectedNewPlan })
      });

      if (!response.ok) throw new Error('Failed to change plan');

      setShowChangePlanModal(false);
      await fetchData();
      alert('Plan changed successfully');
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        <p className="text-gray-500 mt-4">Loading your subscription...</p>
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">No Active Subscription</h2>
          <p className="text-gray-600 mb-6">Start enjoying premium benefits today!</p>
          <Link
            href="/subscriptions/plans"
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-semibold px-8 py-3 rounded-lg"
          >
            View Plans
          </Link>
        </div>
      </div>
    );
  }

  const isBillingDue = subscription.next_billing_date && new Date(subscription.next_billing_date) <= new Date();

  const getStatusBadge = (status) => {
    const styles = {
      trial: 'bg-yellow-100 text-yellow-800',
      active: 'bg-green-100 text-green-800',
      paused: 'bg-gray-100 text-gray-800',
      cancelled: 'bg-red-100 text-red-800',
      expired: 'bg-red-100 text-red-800'
    };

    return (
      <span className={`inline-block px-4 py-2 rounded-full text-sm font-semibold ${styles[status] || 'bg-gray-100 text-gray-800'}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-8">My Subscription</h1>

      {/* Current Subscription Card */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-8 mb-8">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{subscription.plan_name}</h2>
            <p className="text-gray-600 mt-2">
              ${subscription.price} per {subscription.billing_cycle}
            </p>
          </div>
          {getStatusBadge(subscription.status)}
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
          <div>
            <p className="text-sm text-gray-600">Subscription Since</p>
            <p className="font-semibold text-gray-900">
              {new Date(subscription.started_at).toLocaleDateString()}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-600">Next Billing Date</p>
            <p className="font-semibold text-gray-900">
              {new Date(subscription.next_billing_date).toLocaleDateString()}
            </p>
          </div>
        </div>

        {isBillingDue && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-red-900">Payment Due</p>
                <p className="text-sm text-red-700">Your subscription billing date has passed. Pay the outstanding bill or choose a new plan.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={handlePayNow}
                disabled={actionLoading}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium disabled:opacity-50"
              >
                {actionLoading ? 'Processing...' : 'Pay Now'}
              </button>
              <button
                onClick={() => setShowChangePlanModal(true)}
                className="px-4 py-2 bg-yellow-50 hover:bg-yellow-100 text-yellow-900 rounded-lg font-medium"
              >
                Choose New Plan
              </button>
            </div>
          </div>
        )}

        {subscription.status === 'trial' && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-yellow-900">Free Trial Active</p>
              <p className="text-sm text-yellow-700">
                Your trial ends on {new Date(subscription.next_billing_date).toLocaleDateString()}. Payment will be charged after the trial.
              </p>
            </div>
          </div>
        )}

        {subscription.status === 'active' && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6 flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-green-900">Subscription Active</p>
              <p className="text-sm text-green-700">
                Enjoy all premium benefits. Next billing on {new Date(subscription.next_billing_date).toLocaleDateString()}.
              </p>
            </div>
          </div>
        )}

        <div className="flex gap-3 flex-wrap">
          {subscription.status === 'active' ? (
            <>
              <button
                onClick={handlePauseSubscription}
                disabled={actionLoading}
                className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-900 rounded-lg font-medium transition-colors disabled:opacity-50"
              >
                <PauseCircle className="w-4 h-4" />
                Pause Subscription
              </button>
            </>
          ) : subscription.status === 'paused' ? (
            <button
              onClick={handleResumeSubscription}
              disabled={actionLoading}
              className="flex items-center gap-2 px-4 py-2 bg-blue-100 hover:bg-blue-200 text-blue-900 rounded-lg font-medium transition-colors disabled:opacity-50"
            >
              <PlayCircle className="w-4 h-4" />
              Resume Subscription
            </button>
          ) : null}

          <button
            onClick={() => setShowChangePlanModal(true)}
            className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-blue-900 rounded-lg font-medium transition-colors"
          >
            Change Plan
          </button>

          <button
            onClick={handleCancelSubscription}
            disabled={actionLoading}
            className="flex items-center gap-2 px-4 py-2 bg-red-50 hover:bg-red-100 text-red-900 rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            Cancel Subscription
          </button>
        </div>
      </div>

      {/* Change Plan Modal */}
      {showChangePlanModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Change Plan</h3>

            <div className="space-y-2 mb-6 max-h-60 overflow-y-auto">
              {plans.map((plan) => (
                <button
                  key={plan.id}
                  onClick={() => setSelectedNewPlan(plan.id)}
                  className={`w-full p-3 rounded-lg border-2 text-left transition-colors ${
                    selectedNewPlan === plan.id
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <p className="font-semibold text-gray-900">{plan.name}</p>
                  <p className="text-sm text-gray-600">
                    ${plan.price}/{plan.billing_cycle}
                  </p>
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowChangePlanModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-900 rounded-lg font-medium hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleChangePlan}
                disabled={!selectedNewPlan || actionLoading}
                className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium disabled:opacity-50 transition-colors"
              >
                {actionLoading ? 'Processing...' : 'Change Plan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Billing History */}
      {billingHistory.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-8">
          <h3 className="text-xl font-bold text-gray-900 mb-6">Billing History</h3>

          <div className="space-y-3 max-h-96 overflow-y-auto">
            {billingHistory.map((entry) => (
              <div key={entry.id} className="flex justify-between items-center p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium text-gray-900">
                    {new Date(entry.billing_date).toLocaleDateString()}
                  </p>
                  <p className="text-sm text-gray-600">
                    {entry.status.charAt(0).toUpperCase() + entry.status.slice(1)}
                  </p>
                </div>
                <p className="font-semibold text-gray-900">${entry.amount.toFixed(2)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
