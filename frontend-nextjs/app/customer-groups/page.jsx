'use client';

import CustomerGroupsDisplay from '../../components/CustomerGroupsDisplay';

export default function CustomerGroupsPage() {
  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Customer Loyalty Groups
          </h1>
          <p className="text-xl text-gray-600">
            Join our customer groups and enjoy exclusive discounts and benefits
          </p>
        </div>

        <CustomerGroupsDisplay />
      </div>
    </div>
  );
}
