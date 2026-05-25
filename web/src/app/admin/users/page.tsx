'use client';

import { useEffect, useState } from 'react';
import { api, ApiResponse } from '../../../lib/api';

interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  tenant_id: string;
  company_name: string;
  is_active: boolean;
  created_at: string;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ role: '' });

  const fetchUsers = async () => {
    try {
      const params: Record<string, string> = {};
      if (filters.role) params.role = filters.role;
      const response = await api.get<ApiResponse<User[]>>('/admin/users', params);
      if (response.success) {
        setUsers(response.data);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [filters.role]);

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getRoleBadge = (role: string) => {
    const classes: Record<string, string> = {
      'super_admin': 'status-delivered',
      'vendor_admin': 'status-booked',
      'vendor_user': 'status-pending',
      'customer': 'status-pending',
    };
    return `status-badge ${classes[role] || 'status-pending'}`;
  };

  const getRoleDisplay = (role: string) => {
    return role.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };

  return (
    <div>
      <div className="mb-6">
        <h1 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Users</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Manage platform users</p>
      </div>

      <div className="card mb-6">
        <div className="flex gap-4">
          <select
            className="input"
            style={{ width: 'auto' }}
            value={filters.role}
            onChange={(e) => setFilters({ ...filters, role: e.target.value })}
          >
            <option value="">All Roles</option>
            <option value="super_admin">Super Admin</option>
            <option value="vendor_admin">Vendor Admin</option>
            <option value="vendor_user">Vendor User</option>
            <option value="customer">Customer</option>
          </select>
          <button onClick={fetchUsers} className="btn btn-primary">
            Filter
          </button>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div className="text-center" style={{ padding: '3rem' }}>Loading users...</div>
        ) : error ? (
          <div className="error-message">{error}</div>
        ) : users.length === 0 ? (
          <div className="text-center" style={{ padding: '3rem', color: 'var(--text-secondary)' }}>
            No users found
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Company</th>
                <th>Role</th>
                <th>Tenant ID</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user.id}>
                  <td style={{ fontWeight: '500' }}>{user.first_name} {user.last_name}</td>
                  <td>{user.email}</td>
                  <td>{user.company_name || '—'}</td>
                  <td>
                    <span className={getRoleBadge(user.role)}>
                      {getRoleDisplay(user.role)}
                    </span>
                  </td>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{user.tenant_id || '—'}</td>
                  <td>
                    <span className={`status-badge ${user.is_active ? 'status-delivered' : 'status-cancelled'}`}>
                      {user.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>{formatDate(user.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}