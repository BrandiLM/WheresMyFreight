'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api, Invoice } from '../../../lib/api';

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchInvoice = async () => {
      try {
        const response = await api.get<Invoice>(`/invoices/${id}`);
        if (response.success) {
          setInvoice(response.data);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load invoice');
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchInvoice();
  }, [id]);

  const formatCurrency = (amount: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  };

  const getStatusClass = (status: string) => {
    return `status-badge status-${status}`;
  };

  const getStatusDisplay = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  if (loading) {
    return <div className="text-center" style={{ padding: '3rem' }}>Loading invoice...</div>;
  }

  if (error || !invoice) {
    return <div className="error-message">{error || 'Invoice not found'}</div>;
  }

  return (
    <div>
      <div className="mb-6">
        <Link href="/customer/invoices" style={{ color: 'var(--primary)', textDecoration: 'none', fontSize: '0.875rem' }}>
          ← Back to Invoices
        </Link>
      </div>

      {/* Header */}
      <div className="card mb-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: '600', marginBottom: '0.25rem' }}>
              Invoice {invoice.invoice_number}
            </h1>
            <p style={{ color: 'var(--text-secondary)' }}>
              {invoice.tenant_name}
            </p>
          </div>
          <span className={getStatusClass(invoice.status)} style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}>
            {getStatusDisplay(invoice.status)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Invoice Details */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Invoice Details</h2>
          <div className="grid gap-3" style={{ fontSize: '0.875rem' }}>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Invoice Number</span>
              <span style={{ fontWeight: '500' }}>{invoice.invoice_number}</span>
            </div>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Invoice Date</span>
              <span>{formatDate(invoice.created_at)}</span>
            </div>
            {invoice.due_date && (
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>Due Date</span>
                <span style={{ fontWeight: '500' }}>{formatDate(invoice.due_date)}</span>
              </div>
            )}
            {invoice.paid_date && (
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>Paid Date</span>
                <span style={{ color: 'var(--success)' }}>{formatDate(invoice.paid_date)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Currency</span>
              <span>{invoice.currency || 'USD'}</span>
            </div>
          </div>
        </div>

        {/* Amount Summary */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Amount Summary</h2>
          <div className="grid gap-3" style={{ fontSize: '0.875rem' }}>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Subtotal</span>
              <span>{formatCurrency(invoice.amount, invoice.currency)}</span>
            </div>
            {invoice.tax_amount > 0 && (
              <div className="flex justify-between">
                <span style={{ color: 'var(--text-secondary)' }}>Tax</span>
                <span>{formatCurrency(invoice.tax_amount, invoice.currency)}</span>
              </div>
            )}
            <div className="flex justify-between" style={{ borderTop: '1px solid var(--border)', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
              <span style={{ fontWeight: '600' }}>Total</span>
              <span style={{ fontWeight: '600', fontSize: '1.125rem' }}>{formatCurrency(invoice.total_amount, invoice.currency)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Line Items */}
      {invoice.line_items && invoice.line_items.length > 0 && (
        <div className="card mt-6">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Line Items</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Quantity</th>
                <th>Unit Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {invoice.line_items.map((item, index) => (
                <tr key={index}>
                  <td>{item.description}</td>
                  <td>{item.quantity}</td>
                  <td>{formatCurrency(item.unit_price, invoice.currency)}</td>
                  <td>{formatCurrency(item.total, invoice.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Notes */}
      {invoice.notes && (
        <div className="card mt-6">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '0.5rem' }}>Notes</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{invoice.notes}</p>
        </div>
      )}

      {/* Download PDF */}
      <div className="card mt-6">
        {invoice.pdf_url ? (
          <a href={invoice.pdf_url} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
            Download PDF Invoice
          </a>
        ) : (
          <button className="btn btn-secondary" disabled>
            PDF not available
          </button>
        )}
      </div>
    </div>
  );
}