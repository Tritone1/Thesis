'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BarChart3, Users, TrendingUp } from 'lucide-react';

export default function AdminSubscriptionsPage() {
  const [stats, setStats] = useState(null);
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('stats');
  const router = useRouter();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('auth_token');

      // Fetch stats
      const statsRes = await fetch('/api/subscriptions/admin/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (statsRes.status === 403) {
        router.push('/');
        return;
      }

      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData.data);
      }

      // Fetch subscriber list
      const listRes = await fetch('/api/subscriptions/admin/list', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (listRes.ok) {
        const listData = await listRes.json();
        setSubscriptions(listData.data || []);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleProcessBillings = async () => {
    if (!window.confirm('Process all due subscription billings? This will charge all active subscriptions.')) {
      return;
    }

    try {
      const token = localStorage.getItem('auth_token');
      const response = await fetch('/api/subscriptions/admin/process-billings', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Failed to process billings');

      const data = await response.json();
      alert(`Successfully processed ${data.data?.processed || 0} subscriptions`);
      await fetchData();
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 text-center">
        <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        <p className="text-gray-500 mt-4">Loading subscription data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
          Error: {error}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-12">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Subscription Management</h1>
        <button
          onClick={handleProcessBillings}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors"
        >
          Process Billings
        </button>
      </div>

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Monthly Recurring Revenue</p>
                <p className="text-3xl font-bold text-gray-900">${Number(stats.total?.monthly_recurring_revenue || 0).toFixed(2)}</p>
              </div>
              <TrendingUp className="w-12 h-12 text-green-500" />
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Active Subscribers</p>
                <p className="text-3xl font-bold text-gray-900">{(Number(stats.total?.active_subscriptions || 0) + Number(stats.total?.trial_subscriptions || 0))}</p>
              </div>
              <Users className="w-12 h-12 text-blue-500" />
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Subscriptions</p>
                <p className="text-3xl font-bold text-gray-900">{(Number(stats.total?.active_subscriptions || 0) + Number(stats.total?.trial_subscriptions || 0) + Number(stats.total?.paused_subscriptions || 0) + Number(stats.total?.cancelled_subscriptions || 0))}</p>
              </div>
              <BarChart3 className="w-12 h-12 text-purple-500" />
            </div>
          </div>
        </div>
      )}

      {/* Plan Breakdown */}
      {stats?.byPlan && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Subscribers by Plan</h2>

          <div className="space-y-4">
            {stats.byPlan.map((plan, i) => (
              <div key={plan.name || i} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-semibold text-gray-900">{plan.name}</p>
                  <p className="text-sm text-gray-600">${plan.price}/mo</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-gray-900">{plan.subscriber_count}</p>
                  <p className="text-sm text-gray-600">subscribers</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts placeholder for future enhancement */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-8">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Revenue Trend</h3>
          <div className="h-40 flex items-center justify-center text-gray-400">
            Chart placeholder (Coming soon)
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-8">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Churn Rate</h3>
          <div className="h-40 flex items-center justify-center text-gray-400">
            Chart placeholder (Coming soon)
          </div>
        </div>
      </div>

      {/* Active Subscriber List */}
      <div className="mt-8 bg-white rounded-lg border border-gray-200 shadow-sm">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">Active Subscribers ({subscriptions.length})</h2>
        </div>
        {subscriptions.length === 0 ? (
          <div className="p-8 text-center text-gray-400">No active subscribers yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-6 py-3 font-semibold text-gray-600">User</th>
                  <th className="text-left px-6 py-3 font-semibold text-gray-600">Plan</th>
                  <th className="text-left px-6 py-3 font-semibold text-gray-600">Status</th>
                  <th className="text-left px-6 py-3 font-semibold text-gray-600">Discount</th>
                  <th className="text-left px-6 py-3 font-semibold text-gray-600">Member Since</th>
                  <th className="text-left px-6 py-3 font-semibold text-gray-600">Next Billing</th>
                  <th className="text-left px-6 py-3 font-semibold text-gray-600">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {subscriptions.map(sub => (
                  <tr key={sub.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <p className="font-medium text-gray-900">{sub.first_name} {sub.last_name}</p>
                      <p className="text-gray-500 text-xs">{sub.email}</p>
                    </td>
                    <td className="px-6 py-4 font-medium text-gray-900">{sub.plan_name}</td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-semibold ${
                        sub.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        {sub.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-indigo-600 font-semibold">
                      {sub.discount_percentage > 0 ? `${sub.discount_percentage}%` : '—'}
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      {new Date(sub.started_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      {sub.next_billing_date
                        ? new Date(sub.next_billing_date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
                        : '—'}
                    </td>
                    <td className="px-6 py-4 font-semibold text-gray-900">
                      ${Number(sub.price).toFixed(2)}/{sub.billing_cycle}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
