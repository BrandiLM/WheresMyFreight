'use client';

import { useEffect, useState } from 'react';
import { api, User } from '../../../lib/api';

interface Customer extends User {
  created_at: string;
}

export default function VendorCustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const response = await api.get<Customer[]>('/vendor/customers');
        if (response.success) {
          setCustomers(response.data);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load customers');
      } finally {
        setLoading(false);
      }
    };

    fetchCustomers();
  }, []);

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div>
      <div className="mb-6">
        <h1 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Customers</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>View and manage your customer accounts</p>
      </div>

      <div className="card">
        {loading ? (
          <div className="text-center" style={{ padding: '3rem' }}>Loading customers...</div>
        ) : error ? (
          <div className="error-message">{error}</div>
        ) : customers.length === 0 ? (
          <div className="text-center" style={{ padding: '3rem', color: 'var(--text-secondary)' }}>
            No customers found
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Company</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {customers.map(customer => (
                <tr key={customer.id}>
                  <td style={{ fontWeight: '500' }}>{customer.first_name} {customer.last_name}</td>
                  <td>{customer.email}</td>
                  <td>{customer.company_name || '—'}</td>
                  <td>{formatDate(customer.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}