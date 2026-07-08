'use client';

import { useState, useEffect } from 'react';
import { Star, Users, TrendingUp, Gift } from 'lucide-react';

export default function CustomerGroupsDisplay() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [benefits, setBenefits] = useState([]);

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/customer-groups');
      if (!response.ok) throw new Error('Failed to fetch groups');

      const data = await response.json();
      setGroups(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGroupSelect = async (group) => {
    setSelectedGroup(group);
    try {
      const response = await fetch(`/api/customer-groups/${group.id}/benefits`);
      if (response.ok) {
        const data = await response.json();
        setBenefits(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching benefits:', err);
    }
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
        <p className="text-red-700">Error: {error}</p>
      </div>
    );
  }

  const getBenefitIcon = (type) => {
    switch (type) {
      case 'free_shipping':
        return '🚚';
      case 'extended_returns':
        return '↩️';
      case 'priority_support':
        return '📞';
      case 'early_access':
        return '⏰';
      default:
        return '✨';
    }
  };

  return (
    <div className="w-full">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Customer Loyalty Groups</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {groups.map((group) => (
            <button
              key={group.id}
              onClick={() => handleGroupSelect(group)}
              className={`p-6 rounded-lg border-2 transition-all text-left cursor-pointer ${
                selectedGroup?.id === group.id
                  ? 'border-blue-600 bg-blue-50'
                  : 'border-gray-200 hover:border-blue-300'
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <h3 className="text-lg font-semibold text-gray-900">{group.name}</h3>
                <Star className="w-5 h-5 text-yellow-500" />
              </div>

              <p className="text-gray-600 text-sm mb-4">{group.description}</p>

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-green-600" />
                  <span className="text-sm text-gray-700">
                    {group.discount_percentage}% Off
                  </span>
                </div>

                {group.min_annual_purchase > 0 && (
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-600" />
                    <span className="text-sm text-gray-700">
                      Min: ${group.min_annual_purchase.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-4 border-t border-gray-200">
                <span className="text-xs text-gray-600">
                  Tier Level {group.tier_level}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Selected Group Details */}
      {selectedGroup && (
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-8">
          <h3 className="text-2xl font-bold text-gray-900 mb-4">{selectedGroup.name} Benefits</h3>

          {benefits.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {benefits.map((benefit) => (
                <div key={benefit.id} className="p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-start gap-3">
                    <span className="text-2xl">{getBenefitIcon(benefit.benefit_type)}</span>
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900 capitalize">
                        {benefit.benefit_type.replace(/_/g, ' ')}
                      </p>
                      {benefit.benefit_value && (
                        <p className="text-sm text-gray-600 mt-1">{benefit.benefit_value}</p>
                      )}
                      {benefit.description && (
                        <p className="text-sm text-gray-600 mt-1">{benefit.description}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-600">No specific benefits defined for this group.</p>
          )}

          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-900">
              ✓ {selectedGroup.discount_percentage}% discount on all eligible products
            </p>
            {selectedGroup.min_annual_purchase > 0 && (
              <p className="text-sm text-blue-900 mt-2">
                Minimum annual purchase: ${selectedGroup.min_annual_purchase.toLocaleString()}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
