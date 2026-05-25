'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, Shipment, ApiResponse } from '../../../lib/api';

export default function VendorShipmentsPage() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ type: '', status: '' });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });

  const fetchShipments = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(pagination.page), limit: String(pagination.limit) };
      if (filters.type) params.type = filters.type;
      if (filters.status) params.status = filters.status;

      const response = await api.get<ApiResponse<Shipment[]>>('/vendor/shipments', params);
      if (response.success) {
        setShipments(response.data);
        if (response.meta) {
          setPagination(prev => ({ ...prev, total: response.meta!.total, pages: response.meta!.pages }));
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load shipments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShipments();
  }, [pagination.page, filters.type, filters.status]);

  const getStatusDisplay = (shipment: Shipment) => {
    const status = shipment.shipment_type === 'lcl_cfs' ? shipment.lcl_status : shipment.fcl_status;
    return status?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) || '—';
  };

  const getStatusClass = (status: string | null | undefined) => {
    if (!status) return '';
    return `status-badge status-${status}`;
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Shipments</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Manage customer shipments</p>
        </div>
        <Link href="/vendor/shipments/new" className="btn btn-primary">
          + Create Shipment
        </Link>
      </div>

      {/* Filters */}
      <div className="card mb-6">
        <div className="flex gap-4 flex-wrap">
          <select
            className="input"
            style={{ width: 'auto' }}
            value={filters.type}
            onChange={(e) => setFilters({ ...filters, type: e.target.value })}
          >
            <option value="">All Types</option>
            <option value="lcl_cfs">LCL/CFS</option>
            <option value="fcl">FCL</option>
          </select>
          <select
            className="input"
            style={{ width: 'auto' }}
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="booked">Booked</option>
            <option value="in_transit">In Transit</option>
            <option value="arrived_at_cfs">Arrived</option>
            <option value="delivered">Delivered</option>
          </select>
          <button onClick={fetchShipments} className="btn btn-primary">
            Filter
          </button>
        </div>
      </div>

      {/* Shipments Table */}
      <div className="card">
        {loading ? (
          <div className="text-center" style={{ padding: '3rem' }}>Loading shipments...</div>
        ) : error ? (
          <div className="error-message">{error}</div>
        ) : shipments.length === 0 ? (
          <div className="text-center" style={{ padding: '3rem', color: 'var(--text-secondary)' }}>
            No shipments found
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Customer</th>
                <th>Container</th>
                <th>Type</th>
                <th>Status</th>
                <th>Origin</th>
                <th>Destination</th>
                <th>ETA</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shipments.map(shipment => (
                <tr key={shipment.id}>
                  <td>
                    <Link href={`/vendor/shipments/${shipment.id}`} style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: '500' }}>
                      {shipment.reference_number}
                    </Link>
                  </td>
                  <td>{(shipment as any).customer_name || '—'}</td>
                  <td>{shipment.container_number || '—'}</td>
                  <td>{shipment.shipment_type === 'lcl_cfs' ? 'LCL/CFS' : 'FCL'}</td>
                  <td>
                    <span className={getStatusClass(shipment.shipment_type === 'lcl_cfs' ? shipment.lcl_status : shipment.fcl_status)}>
                      {getStatusDisplay(shipment)}
                    </span>
                  </td>
                  <td>{shipment.origin || '—'}</td>
                  <td>{shipment.destination || '—'}</td>
                  <td>{formatDate(shipment.arrival_date || shipment.delivery_date)}</td>
                  <td>
                    <Link href={`/vendor/shipments/${shipment.id}`} className="btn btn-outline" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}>
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="flex justify-between items-center mt-6">
            <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
              Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
            </span>
            <div className="flex gap-2">
              <button className="btn btn-outline" disabled={pagination.page <= 1} onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}>
                Previous
              </button>
              <button className="btn btn-outline" disabled={pagination.page >= pagination.pages} onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}>
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}