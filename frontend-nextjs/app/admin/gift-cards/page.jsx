'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function GiftCardsAdminPage() {
  const router = useRouter();
  const { user, token } = useAuth();
  const [giftCards, setGiftCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    amount: '',
    recipientEmail: '',
    recipientName: '',
    message: '',
    recipientNotify: true
  });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (token) {
      loadGiftCards();
    }
  }, [token]);

  const loadGiftCards = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/gift-cards', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        const data = await response.json();
        setGiftCards(data.data?.giftCards || []);
      } else {
        setError('Failed to load gift cards');
      }
    } catch (err) {
      setError('Error loading gift cards');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGiftCard = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.amount || !formData.recipientEmail) {
      setError('Amount and recipient email are required');
      return;
    }

    try {
      setCreating(true);
      const response = await fetch('/api/gift-cards/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          amount: parseFloat(formData.amount),
          recipientEmail: formData.recipientEmail,
          recipientName: formData.recipientName || 'Gift Card Recipient',
          message: formData.message,
          recipientNotify: formData.recipientNotify
        })
      });

      if (response.ok) {
        const data = await response.json();
        setSuccess(`Gift card created! Code: ${data.data?.code}`);
        setFormData({ amount: '', recipientEmail: '', recipientName: '', message: '', recipientNotify: true });
        setShowCreateForm(false);
        loadGiftCards();
      } else {
        const errData = await response.json();
        setError(errData.message || 'Failed to create gift card');
      }
    } catch (err) {
      setError('Error creating gift card');
      console.error(err);
    } finally {
      setCreating(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  if (!user || user.role !== 'admin') {
    return <div className="text-red-600 p-6">Access denied. Admin only.</div>;
  }

  return (
    <div className="bg-gray-800 rounded-lg p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-white">🎁 Gift Cards Management</h1>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded text-white transition"
        >
          {showCreateForm ? 'Cancel' : '+ Create Gift Card'}
        </button>
      </div>

      {error && (
        <div className="bg-red-500 text-white p-4 rounded mb-4">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-green-500 text-white p-4 rounded mb-4">
          {success}
        </div>
      )}

      {showCreateForm && (
        <div className="bg-gray-700 p-6 rounded-lg mb-6">
          <h2 className="text-xl font-bold text-white mb-4">Create New Gift Card</h2>
          <form onSubmit={handleCreateGiftCard} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-gray-300 mb-2">Amount ($)</label>
                <input
                  type="number"
                  name="amount"
                  value={formData.amount}
                  onChange={handleChange}
                  placeholder="50.00"
                  step="0.01"
                  className="w-full bg-gray-600 text-white px-3 py-2 rounded border border-gray-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-gray-300 mb-2">Recipient Email</label>
                <input
                  type="email"
                  name="recipientEmail"
                  value={formData.recipientEmail}
                  onChange={handleChange}
                  placeholder="recipient@example.com"
                  className="w-full bg-gray-600 text-white px-3 py-2 rounded border border-gray-500"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-2">Recipient Name *</label>
              <input
                type="text"
                name="recipientName"
                value={formData.recipientName}
                onChange={handleChange}
                placeholder="Recipient's name"
                className="w-full bg-gray-600 text-white px-3 py-2 rounded border border-gray-500"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-2">Message (Optional)</label>
              <textarea
                name="message"
                value={formData.message}
                onChange={handleChange}
                placeholder="Gift message..."
                rows="3"
                className="w-full bg-gray-600 text-white px-3 py-2 rounded border border-gray-500"
              />
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                name="recipientNotify"
                checked={formData.recipientNotify}
                onChange={(e) => setFormData(prev => ({ ...prev, recipientNotify: e.target.checked }))}
                id="recipientNotify"
                className="w-4 h-4 rounded"
              />
              <label htmlFor="recipientNotify" className="ml-2 text-sm text-gray-300">
                Send notification email to recipient
              </label>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-600 px-4 py-2 rounded text-white transition"
            >
              {creating ? 'Creating...' : 'Create Gift Card'}
            </button>
          </form>
        </div>
      )}

      {loading ? (
        <div className="text-center text-gray-300">Loading gift cards...</div>
      ) : giftCards.length === 0 ? (
        <div className="text-center text-gray-400 py-12">
          No gift cards yet. {!showCreateForm && 'Click "Create Gift Card" to get started.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-600">
                <th className="text-left py-3 px-4 text-gray-300">Code</th>
                <th className="text-left py-3 px-4 text-gray-300">Amount</th>
                <th className="text-left py-3 px-4 text-gray-300">Balance</th>
                <th className="text-left py-3 px-4 text-gray-300">Recipient Email</th>
                <th className="text-left py-3 px-4 text-gray-300">Status</th>
                <th className="text-left py-3 px-4 text-gray-300">Created</th>
              </tr>
            </thead>
            <tbody>
              {giftCards.map(card => (
                <tr key={card.id} className="border-b border-gray-700 hover:bg-gray-700">
                  <td className="py-3 px-4 text-white font-mono text-sm">{card.code}</td>
                  <td className="py-3 px-4 text-white">${card.amount?.toFixed(2)}</td>
                  <td className="py-3 px-4 text-white">${card.balance?.toFixed(2)}</td>
                  <td className="py-3 px-4 text-gray-300">{card.recipient_email}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-1 rounded text-xs font-bold ${
                      card.is_redeemed 
                        ? 'bg-gray-500 text-gray-100' 
                        : card.balance > 0 
                        ? 'bg-green-600 text-white' 
                        : 'bg-yellow-600 text-white'
                    }`}>
                      {card.is_redeemed ? 'Fully Redeemed' : card.balance > 0 ? 'Active' : 'Partially Used'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-gray-400 text-sm">
                    {new Date(card.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
