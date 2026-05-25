'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '../../../lib/api';

interface LineItem {
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export default function CreateInvoicePage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    customer_id: '',
    shipment_id: '',
    invoice_number: '',
    amount: '',
    tax_amount: '',
    due_date: '',
    notes: '',
  });
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { description: '', quantity: 1, unit_price: 0, total: 0 }
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleLineItemChange = (index: number, field: keyof LineItem, value: string | number) => {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: value };
    if (field === 'quantity' || field === 'unit_price') {
      updated[index].total = Number(updated[index].quantity) * Number(updated[index].unit_price);
    }
    setLineItems(updated);
  };

  const addLineItem = () => {
    setLineItems([...lineItems, { description: '', quantity: 1, unit_price: 0, total: 0 }]);
  };

  const removeLineItem = (index: number) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter((_, i) => i !== index));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const totalAmount = lineItems.reduce((sum, item) => sum + item.total, 0);
      const taxAmount = parseFloat(formData.tax_amount) || 0;

      const response = await api.post<any>('/vendor/invoices', {
        customer_id: formData.customer_id,
        shipment_id: formData.shipment_id || null,
        invoice_number: formData.invoice_number,
        amount: totalAmount,
        tax_amount: taxAmount,
        due_date: formData.due_date || null,
        line_items: lineItems.filter(item => item.description),
        notes: formData.notes,
      });

      if (response.success) {
        router.push('/vendor/invoices');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create invoice');
    } finally {
      setLoading(false);
    }
  };

  const subtotal = lineItems.reduce((sum, item) => sum + item.total, 0);
  const taxAmount = parseFloat(formData.tax_amount) || 0;
  const total = subtotal + taxAmount;

  return (
    <div>
      <div className="mb-6">
        <Link href="/vendor/invoices" style={{ color: 'var(--primary)', textDecoration: 'none', fontSize: '0.875rem' }}>
          ← Back to Invoices
        </Link>
      </div>

      <div className="mb-6">
        <h1 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Create Invoice</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Create a new invoice for your customer</p>
      </div>

      {error && <div className="error-message">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="card mb-6">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Invoice Details</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="form-label">Customer ID *</label>
              <input
                type="text"
                name="customer_id"
                className="input"
                value={formData.customer_id}
                onChange={handleChange}
                placeholder="Customer UUID"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Invoice Number *</label>
              <input
                type="text"
                name="invoice_number"
                className="input"
                value={formData.invoice_number}
                onChange={handleChange}
                placeholder="e.g., INV-001"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Shipment (Optional)</label>
              <input
                type="text"
                name="shipment_id"
                className="input"
                value={formData.shipment_id}
                onChange={handleChange}
                placeholder="Shipment UUID"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Due Date</label>
              <input
                type="date"
                name="due_date"
                className="input"
                value={formData.due_date}
                onChange={handleChange}
              />
            </div>
          </div>
        </div>

        <div className="card mb-6">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Line Items</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Description</th>
                <th>Quantity</th>
                <th>Unit Price</th>
                <th>Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {lineItems.map((item, index) => (
                <tr key={index}>
                  <td>
                    <input
                      type="text"
                      className="input"
                      value={item.description}
                      onChange={(e) => handleLineItemChange(index, 'description', e.target.value)}
                      placeholder="Service description"
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      className="input"
                      value={item.quantity}
                      onChange={(e) => handleLineItemChange(index, 'quantity', parseInt(e.target.value) || 0)}
                      style={{ width: '80px' }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      className="input"
                      value={item.unit_price}
                      onChange={(e) => handleLineItemChange(index, 'unit_price', parseFloat(e.target.value) || 0)}
                      style={{ width: '100px' }}
                    />
                  </td>
                  <td style={{ fontWeight: '500' }}>
                    ${item.total.toFixed(2)}
                  </td>
                  <td>
                    {lineItems.length > 1 && (
                      <button type="button" onClick={() => removeLineItem(index)} style={{ color: 'var(--error)', background: 'none', border: 'none', cursor: 'pointer' }}>
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={addLineItem} className="btn btn-outline mt-4" style={{ fontSize: '0.875rem' }}>
            + Add Line Item
          </button>
        </div>

        <div className="card mb-6">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Totals</h2>
          <div className="grid gap-3" style={{ maxWidth: '300px' }}>
            <div className="flex justify-between">
              <span style={{ color: 'var(--text-secondary)' }}>Subtotal</span>
              <span style={{ fontWeight: '500' }}>${subtotal.toFixed(2)}</span>
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Tax Amount</label>
              <input
                type="number"
                name="tax_amount"
                className="input"
                value={formData.tax_amount}
                onChange={handleChange}
                placeholder="0.00"
                step="0.01"
              />
            </div>
            <div className="flex justify-between" style={{ borderTop: '1px solid var(--border)', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
              <span style={{ fontWeight: '600' }}>Total</span>
              <span style={{ fontWeight: '600', fontSize: '1.125rem' }}>${total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <div className="card mb-6">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Notes</h2>
          <div className="form-group">
            <textarea
              name="notes"
              className="input"
              value={formData.notes}
              onChange={handleChange}
              rows={3}
              placeholder="Optional notes for the invoice"
            />
          </div>
        </div>

        <div className="flex gap-4">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Creating...' : 'Create Invoice'}
          </button>
          <Link href="/vendor/invoices" className="btn btn-outline">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}