'use client';

import { useState, useEffect } from 'react';
import { MapPin, Phone, Clock, CheckCircle, AlertCircle } from 'lucide-react';

export default function PickupStatusDisplay({ orderId }) {
  const [pickup, setPickup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPickupStatus();
  }, [orderId]);

  const fetchPickupStatus = async () => {
    try {
      const response = await fetch(`/api/pickup-locations/orders/${orderId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        if (response.status === 404) {
          setPickup(null);
        } else {
          throw new Error('Failed to fetch pickup status');
        }
      } else {
        const data = await response.json();
        setPickup(data.data);
      }
    } catch (err) {
      setError(err.message);
      setPickup(null);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status) => {
    const iconClass = 'w-5 h-5';
    switch (status) {
      case 'ready':
        return <CheckCircle className={`${iconClass} text-green-500`} />;
      case 'picked_up':
        return <CheckCircle className={`${iconClass} text-blue-500`} />;
      case 'cancelled':
        return <AlertCircle className={`${iconClass} text-red-500`} />;
      default:
        return <AlertCircle className={`${iconClass} text-yellow-500`} />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'ready':
        return 'bg-green-50 border-green-200';
      case 'picked_up':
        return 'bg-blue-50 border-blue-200';
      case 'cancelled':
        return 'bg-red-50 border-red-200';
      default:
        return 'bg-yellow-50 border-yellow-200';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'pending':
        return 'Pending - We\'re preparing your order for pickup';
      case 'ready':
        return 'Ready for Pickup - Your order is ready to collect';
      case 'picked_up':
        return 'Picked Up - Thank you for your purchase!';
      case 'cancelled':
        return 'Cancelled - This pickup has been cancelled';
      default:
        return status;
    }
  };

  if (loading) {
    return (
      <div className="text-center py-4">
        <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!pickup) {
    return null; // Not a pickup order
  }

  return (
    <div className={`border-2 rounded-lg p-4 ${getStatusColor(pickup.status)}`}>
      <div className="flex items-start gap-3 mb-4">
        {getStatusIcon(pickup.status)}
        <div className="flex-grow">
          <h3 className="font-semibold text-gray-900">Local Pickup</h3>
          <p className="text-sm text-gray-600">{getStatusText(pickup.status)}</p>
        </div>
      </div>

      {error && (
        <div className="mb-3 p-2 bg-red-100 text-red-700 text-sm rounded">
          {error}
        </div>
      )}

      {pickup.location_name && (
        <div className="space-y-2 text-sm">
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-gray-600 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-gray-900">{pickup.location_name}</div>
              <div className="text-gray-600">
                {pickup.address_line_1}
                {pickup.address_line_2 && <>, {pickup.address_line_2}</>}
              </div>
              <div className="text-gray-600">
                {pickup.city}, {pickup.postal_code}
              </div>
            </div>
          </div>

          {pickup.phone && (
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-gray-600" />
              <a href={`tel:${pickup.phone}`} className="text-blue-500 hover:underline">
                {pickup.phone}
              </a>
            </div>
          )}

          {pickup.pickup_date && (
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-gray-600" />
              <span>
                Scheduled: {new Date(pickup.pickup_date).toLocaleDateString()} at{' '}
                {new Date(pickup.pickup_date).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                })}
              </span>
            </div>
          )}

          {pickup.pickup_notes && (
            <div className="mt-2 p-2 bg-white bg-opacity-50 rounded text-gray-700">
              <strong>Notes:</strong> {pickup.pickup_notes}
            </div>
          )}

          {pickup.picked_up_at && (
            <div className="mt-2 text-sm text-gray-600">
              <strong>Picked up:</strong> {new Date(pickup.picked_up_at).toLocaleString()}
              {pickup.picked_up_by_name && ` by ${pickup.picked_up_by_name}`}
            </div>
          )}
        </div>
      )}

      {pickup.status === 'ready' && (
        <div className="mt-4 p-3 bg-white bg-opacity-70 rounded border border-current text-sm">
          <p className="font-medium text-green-700">
            Your order is ready! Please pick it up at your earliest convenience.
          </p>
        </div>
      )}
    </div>
  );
}
