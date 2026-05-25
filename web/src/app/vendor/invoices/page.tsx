'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, Invoice, ApiResponse } from '../../../lib/api';

export default function VendorInvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(pagination.page), limit: String(pagination.limit) };
      const response = await api.get<ApiResponse<Invoice[]>>('/vendor/invoices', params);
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
  }, [pagination.page]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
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
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Invoices</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Manage invoices for your customers</p>
        </div>
        <Link href="/vendor/invoices/new" className="btn btn-primary">
          + Create Invoice
        </Link>
      </div>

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
                <th>Customer</th>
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
                  <td style={{ fontWeight: '500' }}>{invoice.invoice_number}</td>
                  <td>{(invoice as any).customer_name || '—'}</td>
                  <td>{(invoice as any).shipment_ref || '—'}</td>
                  <td style={{ fontWeight: '500' }}>{formatCurrency(invoice.total_amount)}</td>
                  <td>
                    <span className={getStatusClass(invoice.status)}>
                      {getStatusDisplay(invoice.status)}
                    </span>
                  </td>
                  <td>{formatDate(invoice.due_date)}</td>
                  <td>
                    <button className="btn btn-outline" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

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