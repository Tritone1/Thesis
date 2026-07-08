'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useComparison } from '../context/ComparisonContext';

export default function ComparisonSelector({ products = [] }) {
  const { selectedProducts, removeFromComparison, clearComparison } = useComparison();
  const [showModal, setShowModal] = useState(false);
  const router = useRouter();

  const compare = () => {
    if (selectedProducts.length < 2) {
      alert('Please select at least 2 products to compare');
      return;
    }
    const query = selectedProducts.map(id => `id=${id}`).join('&');
    router.push(`/compare?${query}`);
  };

  return (
    <div className="fixed bottom-6 right-6 z-40">
      {/* Floating Button */}
      <button
        onClick={() => setShowModal(!showModal)}
        className="w-14 h-14 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg flex items-center justify-center transition-all hover:scale-110"
        title="Product Comparison"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
        {selectedProducts.length > 0 && (
          <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center">
            {selectedProducts.length}
          </span>
        )}
      </button>

      {/* Modal */}
      {showModal && (
        <div className="mb-4 bg-white rounded-lg shadow-xl p-4 w-80 animate-in fade-in slide-in-from-bottom-4">
          <h3 className="font-semibold text-gray-900 mb-3">
            Compare Products ({selectedProducts.length}/4)
          </h3>

          {/* Product List */}
          {selectedProducts.length > 0 ? (
            <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
              {products
                .filter(p => selectedProducts.includes(p.id))
                .map(product => (
                  <div key={product.id} className="flex items-center justify-between bg-gray-50 p-2 rounded">
                    <span className="text-sm truncate flex-1">{product.name}</span>
                    <button
                      onClick={() => removeFromComparison(product.id)}
                      className="text-red-500 hover:text-red-700 font-bold"
                    >
                      ✕
                    </button>
                  </div>
                ))}
            </div>
          ) : (
            <p className="text-gray-500 text-sm mb-4 italic">Select products from the list below</p>
          )}

          {/* Actions */}
          <div className="space-y-2 border-t pt-3">
            <button
              onClick={compare}
              disabled={selectedProducts.length < 2}
              className={`w-full py-2 rounded font-medium transition-colors ${
                selectedProducts.length >= 2
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              Compare ({selectedProducts.length})
            </button>
            <button
              onClick={clearComparison}
              className="w-full py-2 rounded font-medium bg-gray-200 hover:bg-gray-300 text-gray-900 transition-colors"
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
