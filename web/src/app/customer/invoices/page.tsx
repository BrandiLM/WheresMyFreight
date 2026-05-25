'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, Invoice, ApiResponse } from '../../../lib/api';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ status: '' });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(pagination.page), limit: String(pagination.limit) };
      if (filters.status) params.status = filters.status;

      const response = await api.get<ApiResponse<Invoice[]>>('/invoices', params);
      if (response.success) {
        setInvoices(response.data);
        if (response.meta) {
          setPagination(prev => ({ ...prev, total: response.meta!.total, pages: response.meta!.pages }));
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load invoices');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [pagination.page, filters.status]);

  const formatCurrency = (amount: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getStatusClass = (status: string) => {
    return `status-badge status-${status}`;
  };

  const getStatusDisplay = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  return (
    <div>
      <div className="mb-6">
        <h1 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Invoices</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>View and download your invoices</p>
      </div>

      {/* Filters */}
      <div className="card mb-6">
        <div className="flex gap-4">
          <select
            className="input"
            style={{ width: 'auto' }}
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          >
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button onClick={fetchInvoices} className="btn btn-primary">
            Filter
          </button>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="card">
        {loading ? (
          <div className="text-center" style={{ padding: '3rem' }}>Loading invoices...</div>
        ) : error ? (
          <div className="error-message">{error}</div>
        ) : invoices.length === 0 ? (
          <div className="text-center" style={{ padding: '3rem', color: 'var(--text-secondary)' }}>
            No invoices found
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Tenant</th>
                <th>Shipment</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Due Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map(invoice => (
                <tr key={invoice.id}>
                  <td>
                    <Link href={`/customer/invoices/${invoice.id}`} style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: '500' }}>
                      {invoice.invoice_number}
                    </Link>
                  </td>
                  <td>{invoice.tenant_name || '—'}</td>
                  <td>{invoice.shipment_id ? (
                    <span style={{ fontSize: '0.875rem' }}>Ref: {invoice.invoice_number}</span>
                  ) : '—'}</td>
                  <td style={{ fontWeight: '500' }}>{formatCurrency(invoice.total_amount, invoice.currency)}</td>
                  <td>
                    <span className={getStatusClass(invoice.status)}>
                      {getStatusDisplay(invoice.status)}
                    </span>
                  </td>
                  <td>{formatDate(invoice.due_date)}</td>
                  <td>
                    {invoice.pdf_url ? (
                      <a href={invoice.pdf_url} target="_blank" rel="noopener noreferrer" className="btn btn-outline" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}>
                        Download PDF
                      </a>
                    ) : (
                      <button className="btn btn-outline" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }} disabled>
                        PDF Pending
                      </button>
                    )}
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
              <button
                className="btn btn-outline"
                disabled={pagination.page <= 1}
                onClick={() => setPagination(p => ({ ...p, page: p.page - 1 }))}
              >
                Previous
              </button>
              <button
                className="btn btn-outline"
                disabled={pagination.page >= pagination.pages}
                onClick={() => setPagination(p => ({ ...p, page: p.page + 1 }))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}