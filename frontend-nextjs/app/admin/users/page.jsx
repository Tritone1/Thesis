'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';

export default function AdminUsers() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [updating, setUpdating] = useState({});

  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      try {
        const response = await fetch(`http://localhost:4000/api/admin/users?page=${page}`, {
          credentials: 'include',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
          }
        });

        if (response.ok) {
          const data = await response.json();
          setUsers(data.data.users);
          setTotalPages(data.data.pagination.totalPages);
        }
      } catch (error) {
        console.error('Failed to fetch users:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      fetchUsers();
    }
  }, [user, page]);

  const handleRoleChange = async (userId, newRole) => {
    setUpdating({ ...updating, [userId]: true });
    try {
      const response = await fetch(`http://localhost:4000/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ role: newRole })
      });

      if (response.ok) {
        const data = await response.json();
        setUsers(users.map((u) =>
          u.id === userId ? { ...u, role: newRole } : u
        ));
        alert('User role updated successfully!');
      } else {
        alert('Failed to update user role');
      }
    } catch (error) {
      console.error('Failed to update user:', error);
      alert('Error updating user role');
    } finally {
      setUpdating({ ...updating, [userId]: false });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Users Management</h1>
      </div>

      {/* Users Table */}
      <div className="bg-gray-800 rounded-lg border border-gray-700 overflow-hidden">
        {loading ? (
          <div className="p-6 text-center">Loading users...</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-700 border-b border-gray-600">
                  <tr>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Email</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Name</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Phone</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Role</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Orders</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Joined</th>
                    <th className="text-left py-4 px-6 text-gray-300 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b border-gray-700 hover:bg-gray-700 transition">
                      <td className="py-4 px-6 font-mono text-sm">{u.email}</td>
                      <td className="py-4 px-6">
                        <p className="font-semibold">
                          {u.first_name} {u.last_name}
                        </p>
                      </td>
                      <td className="py-4 px-6 text-sm">{u.phone || 'N/A'}</td>
                      <td className="py-4 px-6">
                        <span className={`px-3 py-1 rounded text-xs font-semibold ${
                          u.role === 'admin' ? 'bg-purple-900 text-purple-300' : 'bg-blue-900 text-blue-300'
                        }`}>
                          {u.role.charAt(0).toUpperCase() + u.role.slice(1)}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <p className="font-semibold">{u.order_count}</p>
                      </td>
                      <td className="py-4 px-6 text-sm text-gray-400">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-4 px-6">
                        {u.role === 'customer' ? (
                          <button
                            onClick={() => handleRoleChange(u.id, 'admin')}
                            disabled={updating[u.id]}
                            className="text-yellow-400 hover:text-yellow-300 text-sm font-semibold disabled:opacity-50"
                          >
                            {updating[u.id] ? 'Updating...' : 'Make Admin'}
                          </button>
                        ) : (
                          <button
                            onClick={() => handleRoleChange(u.id, 'customer')}
                            disabled={updating[u.id]}
                            className="text-orange-400 hover:text-orange-300 text-sm font-semibold disabled:opacity-50"
                          >
                            {updating[u.id] ? 'Updating...' : 'Make Customer'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="bg-gray-700 px-6 py-4 flex justify-between items-center">
              <button
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                className="px-4 py-2 bg-gray-600 rounded disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-gray-300">
                Page {page} of {totalPages}
              </span>
              <button
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="px-4 py-2 bg-gray-600 rounded disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
