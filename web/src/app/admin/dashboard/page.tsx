'use client';

import { useEffect, useState } from 'react';
import { api } from '../../../lib/api';

interface Analytics {
  tenants: number;
  users: number;
  shipments: number;
  invoices: {
    total: number;
    total_amount: number;
    paid_amount: number;
    overdue_amount: number;
  };
}

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const response = await api.get<Analytics>('/admin/analytics');
        if (response.success) {
          setAnalytics(response.data);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load analytics');
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  if (loading) {
    return <div className="text-center" style={{ padding: '3rem' }}>Loading...</div>;
  }

  if (error) {
    return <div className="error-message">{error}</div>;
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  };

  return (
    <div>
      <div className="mb-6">
        <h1 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Platform Dashboard</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Overview of the Where&apos;s My Freight platform</p>
      </div>

      <div className="stats-grid mb-8">
        <div className="stat-card">
          <div className="stat-label">Active Tenants</div>
          <div className="stat-value">{analytics?.tenants || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Users</div>
          <div className="stat-value">{analytics?.users || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Shipments</div>
          <div className="stat-value">{analytics?.shipments || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Invoices</div>
          <div className="stat-value">{analytics?.invoices?.total || 0}</div>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Invoice Amount</div>
          <div className="stat-value">{formatCurrency(analytics?.invoices?.total_amount || 0)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Paid Amount</div>
          <div className="stat-value" style={{ color: 'var(--success)' }}>{formatCurrency(analytics?.invoices?.paid_amount || 0)}</div>
        </div>
        <div className="stat-card" style={{ borderLeft: (analytics?.invoices?.overdue_amount || 0) > 0 ? '3px solid var(--error)' : 'none' }}>
          <div className="stat-label" style={{ color: (analytics?.invoices?.overdue_amount || 0) > 0 ? 'var(--error)' : 'inherit' }}>Overdue</div>
          <div className="stat-value" style={{ color: (analytics?.invoices?.overdue_amount || 0) > 0 ? 'var(--error)' : 'inherit' }}>
            {formatCurrency(analytics?.invoices?.overdue_amount || 0)}
          </div>
        </div>
      </div>
    </div>
  );
}