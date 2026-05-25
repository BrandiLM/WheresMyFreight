'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, Shipment } from '../../../lib/api';

interface VendorDashboardData {
  stats: {
    pending_bookings: number;
    in_transit: number;
    arrived: number;
    delivered: number;
    total_revenue: number;
    pending_invoices: number;
    overdue_invoices: number;
  };
  recent_shipments: Shipment[];
  pending_arrivals: Shipment[];
}

export default function VendorDashboard() {
  const [data, setData] = useState<VendorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const response = await api.get<VendorDashboardData>('/vendor/dashboard');
        if (response.success) {
          setData(response.data);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="text-center" style={{ padding: '3rem 0' }}>
        Loading dashboard...
      </div>
    );
  }

  if (error) {
    return <div className="error-message">{error}</div>;
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getStatusClass = (status: string | null | undefined) => {
    if (!status) return '';
    return `status-badge status-${status}`;
  };

  const getStatusDisplay = (shipment: Shipment) => {
    const status = shipment.shipment_type === 'lcl_cfs' ? shipment.lcl_status : shipment.fcl_status;
    return status?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  return (
    <div>
      <div className="mb-6">
        <h1 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Vendor Dashboard</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Manage shipments and track operations</p>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid mb-8">
        <div className="stat-card">
          <div className="stat-label">Pending Bookings</div>
          <div className="stat-value">{data?.stats.pending_bookings || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">In Transit</div>
          <div className="stat-value">{data?.stats.in_transit || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Arrived</div>
          <div className="stat-value">{data?.stats.arrived || 0}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Delivered</div>
          <div className="stat-value">{data?.stats.delivered || 0}</div>
        </div>
      </div>

      {/* Revenue Stats */}
      <div className="stats-grid mb-8">
        <div className="stat-card">
          <div className="stat-label">Total Revenue</div>
          <div className="stat-value">{formatCurrency(data?.stats.total_revenue || 0)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending Invoices</div>
          <div className="stat-value">{formatCurrency(data?.stats.pending_invoices || 0)}</div>
        </div>
        <div className="stat-card" style={{ borderLeft: data?.stats.overdue_invoices ? '3px solid var(--error)' : 'none' }}>
          <div className="stat-label" style={{ color: data?.stats.overdue_invoices ? 'var(--error)' : 'inherit' }}>Overdue</div>
          <div className="stat-value" style={{ color: data?.stats.overdue_invoices ? 'var(--error)' : 'inherit' }}>
            {formatCurrency(data?.stats.overdue_invoices || 0)}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card mb-8">
        <h2 style={{ fontSize: '1.125rem', fontWeight: '600', marginBottom: '1rem' }}>Quick Actions</h2>
        <div className="flex gap-4">
          <Link href="/vendor/shipments/new" className="btn btn-primary">
            + Create Shipment
          </Link>
          <Link href="/vendor/invoices/new" className="btn btn-outline">
            + Create Invoice
          </Link>
        </div>
      </div>

      {/* Recent Shipments */}
      <div className="card mb-8">
        <div className="flex justify-between items-center mb-4">
          <h2 style={{ fontSize: '1.125rem', fontWeight: '600' }}>Recent Shipments</h2>
          <Link href="/vendor/shipments" style={{ color: 'var(--primary)', fontSize: '0.875rem', textDecoration: 'none' }}>
            View All →
          </Link>
        </div>

        {data?.recent_shipments && data.recent_shipments.length > 0 ? (
          <table className="table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Customer</th>
                <th>Type</th>
                <th>Status</th>
                <th>Origin</th>
                <th>Destination</th>
              </tr>
            </thead>
            <tbody>
              {data.recent_shipments.map(shipment => (
                <tr key={shipment.id}>
                  <td>
                    <Link href={`/vendor/shipments/${shipment.id}`} style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: '500' }}>
                      {shipment.reference_number}
                    </Link>
                  </td>
                  <td>{(shipment as any).customer_name || '—'}</td>
                  <td>{shipment.shipment_type === 'lcl_cfs' ? 'LCL/CFS' : 'FCL'}</td>
                  <td>
                    <span className={getStatusClass(shipment.shipment_type === 'lcl_cfs' ? shipment.lcl_status : shipment.fcl_status)}>
                      {getStatusDisplay(shipment)}
                    </span>
                  </td>
                  <td>{shipment.origin || '—'}</td>
                  <td>{shipment.destination || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="text-center" style={{ padding: '2rem', color: 'var(--text-secondary)' }}>
            No shipments yet
          </div>
        )}
      </div>

      {/* Pending Arrivals */}
      {data?.pending_arrivals && data.pending_arrivals.length > 0 && (
        <div className="card">
          <div className="mb-4">
            <h2 style={{ fontSize: '1.125rem', fontWeight: '600' }}>Pending Arrivals (Next 7 Days)</h2>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {data.pending_arrivals.map(arrival => (
              <div key={arrival.id} style={{ padding: '1rem', background: 'var(--background)', borderRadius: '6px' }}>
                <div style={{ fontWeight: '500', marginBottom: '0.25rem' }}>{arrival.reference_number}</div>
                <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  {arrival.container_number && `Container: ${arrival.container_number}`}
                </div>
                <div style={{ fontSize: '0.875rem', color: 'var(--warning)' }}>
                  Arriving: {formatDate(arrival.arrival_date)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}