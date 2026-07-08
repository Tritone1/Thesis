'use client';

import { useState, useEffect } from 'react';
import { MapPin, Phone, Clock, Users } from 'lucide-react';

export default function PickupLocationSelector({ onSelect, currentSelection = null, shippingCountry = '', shippingCity = '' }) {
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(currentSelection?.location_id || '');
  const [city, setCity] = useState('');

  const isHungary = shippingCountry.toLowerCase() === 'hungary';
  const isBudapest = shippingCity.trim().toLowerCase() === 'budapest';

  // Availability checks — skip fetching if not available
  const unavailableCountry = shippingCountry && !isHungary;
  const unavailableCity = isHungary && shippingCity && !isBudapest;

  useEffect(() => {
    if (unavailableCountry || unavailableCity) return;
    fetchLocations();
  }, [city, unavailableCountry, unavailableCity]);

  const fetchLocations = async () => {
    try {
      setLoading(true);
      setError('');
      const url = city 
        ? `/api/pickup-locations?city=${encodeURIComponent(city)}`
        : '/api/pickup-locations';
      
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch pickup locations');
      
      const data = await response.json();
      setLocations(data.data || []);
    } catch (err) {
      setError(err.message);
      setLocations([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (location) => {
    setSelectedId(location.id);
    onSelect(location);
  };

  const formatHours = (hours) => {
    if (!hours) return 'Hours not available';
    try {
      const parsed = typeof hours === 'string' ? JSON.parse(hours) : hours;
      return `${parsed.monday?.open || 'Closed'} - ${parsed.monday?.close || ''}`;
    } catch {
      return 'See location details';
    }
  };

  return (
    <div className="w-full">

      {/* Country not supported */}
      {unavailableCountry && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg mb-4">
          <span className="text-2xl">🌍</span>
          <div>
            <p className="font-semibold text-amber-800">Local pickup not available in your country yet</p>
            <p className="text-sm text-amber-700 mt-1">
              We're working hard to expand our pickup network. Pickup locations will be available in <strong>{shippingCountry}</strong> very soon!
            </p>
          </div>
        </div>
      )}

      {/* Hungary but non-Budapest city */}
      {unavailableCity && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg mb-4">
          <span className="text-2xl">📍</span>
          <div>
            <p className="font-semibold text-amber-800">No pickup locations in {shippingCity} yet</p>
            <p className="text-sm text-amber-700 mt-1">
              We're expanding across Hungary! Pickup locations in <strong>{shippingCity}</strong> are coming very soon. Currently we serve Budapest.
            </p>
          </div>
        </div>
      )}

      {/* Normal flow — Hungary/Budapest or no country set */}
      {!unavailableCountry && !unavailableCity && (
        <>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search by City (Optional)
            </label>
            <input
              type="text"
              placeholder="Enter city..."
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg">
              {error}
            </div>
          )}

          {loading && (
            <div className="text-center py-8">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              <p className="text-gray-500 mt-2">Loading pickup locations...</p>
            </div>
          )}

          <div className="space-y-3 max-h-96 overflow-y-auto">
            {locations.length === 0 && !loading ? (
              <div className="text-center py-8 text-gray-500">
                No pickup locations found. Try a different search.
              </div>
            ) : (
          locations.map((location) => (
            <div
              key={location.id}
              onClick={() => handleSelect(location)}
              className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${
                selectedId === location.id
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 mt-1">
                  <MapPin className="w-5 h-5 text-blue-500" />
                </div>
                <div className="flex-grow">
                  <h3 className="font-semibold text-gray-900">{location.name}</h3>
                  
                  <div className="mt-2 space-y-1 text-sm text-gray-600">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      <span>
                        {location.address_line_1}
                        {location.address_line_2 && `, ${location.address_line_2}`}
                      </span>
                    </div>
                    
                    <div>
                      {location.city}, {location.state} {location.postal_code}
                    </div>

                    {location.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4" />
                        <a href={`tel:${location.phone}`} className="text-blue-500 hover:underline">
                          {location.phone}
                        </a>
                      </div>
                    )}

                    {location.opening_hours && (
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        <span>{formatHours(location.opening_hours)}</span>
                      </div>
                    )}

                    {location.max_daily_pickups && (
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4" />
                        <span>
                          Available: {location.max_daily_pickups - (location.current_daily_pickups || 0)}/
                          {location.max_daily_pickups}
                        </span>
                      </div>
                    )}
                  </div>

                  {location.description && (
                    <p className="mt-2 text-sm text-gray-600 italic">{location.description}</p>
                  )}
                </div>

                <div className="flex-shrink-0">
                  <input
                    type="radio"
                    checked={selectedId === location.id}
                    onChange={() => handleSelect(location)}
                    className="w-5 h-5 text-blue-500"
                  />
                </div>
              </div>
            </div>
          ))
        )}
          </div>

          {selectedId && (
            <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm text-green-700">
                ✓ Pickup location selected. You will receive pickup instructions via email.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
