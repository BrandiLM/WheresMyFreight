'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, ApiResponse } from '../../../lib/api';

interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  tenant_type: string;
  contact_email: string;
  is_active: boolean;
  created_at: string;
}

export default function AdminTenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    subdomain: '',
    tenant_type: 'cfs',
    contact_email: '',
  });
  const [creating, setCreating] = useState(false);

  const fetchTenants = async () => {
    try {
      const response = await api.get<ApiResponse<Tenant[]>>('/admin/tenants');
      if (response.success) {
        setTenants(response.data);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load tenants');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTenants();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const response = await api.post<any>('/admin/tenants', formData);
      if (response.success) {
        setShowCreateForm(false);
        setFormData({ name: '', subdomain: '', tenant_type: 'cfs', contact_email: '' });
        fetchTenants();
      }
    } catch (err: any) {
      alert(err.message || 'Failed to create tenant');
    } finally {
      setCreating(false);
    }
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Tenants</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Manage CFS warehouses and carriers</p>
        </div>
        <button onClick={() => setShowCreateForm(!showCreateForm)} className="btn btn-primary">
          + Create Tenant
        </button>
      </div>

      {showCreateForm && (
        <div className="card mb-6" style={{ border: '2px solid var(--primary)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Create New Tenant</h2>
          <form onSubmit={handleCreate}>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Company Name *</label>
                <input
                  type="text"
                  className="input"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Subdomain *</label>
                <input
                  type="text"
                  className="input"
                  value={formData.subdomain}
                  onChange={(e) => setFormData({ ...formData, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')})}
                  placeholder="e.g., easley"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Type</label>
                <select className="input" value={formData.tenant_type} onChange={(e) => setFormData({ ...formData, tenant_type: e.target.value })}>
                  <option value="cfs">CFS Warehouse</option>
                  <option value="drayage">Drayage Carrier</option>
                  <option value="both">Both</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Contact Email</label>
                <input
                  type="email"
                  className="input"
                  value={formData.contact_email}
                  onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? 'Creating...' : 'Create Tenant'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setShowCreateForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        {loading ? (
          <div className="text-center" style={{ padding: '3rem' }}>Loading tenants...</div>
        ) : error ? (
          <div className="error-message">{error}</div>
        ) : tenants.length === 0 ? (
          <div className="text-center" style={{ padding: '3rem', color: 'var(--text-secondary)' }}>
            No tenants found
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Subdomain</th>
                <th>Type</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map(tenant => (
                <tr key={tenant.id}>
                  <td style={{ fontWeight: '500' }}>{tenant.name}</td>
                  <td>{tenant.subdomain}</td>
                  <td style={{ textTransform: 'capitalize' }}>{tenant.tenant_type}</td>
                  <td>{tenant.contact_email || '—'}</td>
                  <td>
                    <span className={`status-badge ${tenant.is_active ? 'status-delivered' : 'status-cancelled'}`}>
                      {tenant.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>{formatDate(tenant.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}