'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '../../../context/AuthContext';
import { useEffect, useState } from 'react';
import CustomerGroupsAdmin from '../../../components/CustomerGroupsAdmin';

export default function AdminCustomerGroupsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (mounted && (!user || user.role !== 'admin')) {
      router.push('/');
    }
  }, [mounted, user]);

  if (!mounted) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <CustomerGroupsAdmin />
    </div>
  );
}
