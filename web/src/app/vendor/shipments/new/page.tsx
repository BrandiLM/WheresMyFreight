'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '../../../lib/api';

export default function CreateShipmentPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    customer_id: '',
    shipment_type: 'lcl_cfs',
    reference_number: '',
    container_number: '',
    bill_of_lading: '',
    origin: '',
    destination: '',
    description: '',
    weight_kg: '',
    volume_cbm: '',
    pieces: '',
    vessel_name: '',
    voyage_number: '',
    port_of_loading: '',
    port_of_discharge: '',
    container_size: '',
    seal_number: '',
    chassis_number: '',
    consignee_name: '',
    notify_party: '',
    warehouse_location: '',
    arrival_date: '',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const payload: any = {
        customer_id: formData.customer_id,
        shipment_type: formData.shipment_type,
        reference_number: formData.reference_number,
      };

      // Add optional fields if filled
      if (formData.container_number) payload.container_number = formData.container_number;
      if (formData.bill_of_lading) payload.bill_of_lading = formData.bill_of_lading;
      if (formData.origin) payload.origin = formData.origin;
      if (formData.destination) payload.destination = formData.destination;
      if (formData.description) payload.description = formData.description;
      if (formData.weight_kg) payload.weight_kg = parseFloat(formData.weight_kg);
      if (formData.volume_cbm) payload.volume_cbm = parseFloat(formData.volume_cbm);
      if (formData.pieces) payload.pieces = parseInt(formData.pieces);
      if (formData.vessel_name) payload.vessel_name = formData.vessel_name;
      if (formData.voyage_number) payload.voyage_number = formData.voyage_number;
      if (formData.port_of_loading) payload.port_of_loading = formData.port_of_loading;
      if (formData.port_of_discharge) payload.port_of_discharge = formData.port_of_discharge;
      if (formData.container_size) payload.container_size = formData.container_size;
      if (formData.seal_number) payload.seal_number = formData.seal_number;
      if (formData.chassis_number) payload.chassis_number = formData.chassis_number;
      if (formData.consignee_name) payload.consignee_name = formData.consignee_name;
      if (formData.notify_party) payload.notify_party = formData.notify_party;
      if (formData.warehouse_location) payload.warehouse_location = formData.warehouse_location;
      if (formData.arrival_date) payload.arrival_date = formData.arrival_date;
      if (formData.notes) payload.notes = formData.notes;

      const response = await api.post<any>('/vendor/shipments', payload);
      if (response.success) {
        router.push(`/vendor/shipments/${response.data.id}`);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create shipment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <Link href="/vendor/shipments" style={{ color: 'var(--primary)', textDecoration: 'none', fontSize: '0.875rem' }}>
          ← Back to Shipments
        </Link>
      </div>

      <div className="mb-6">
        <h1 style={{ fontSize: '1.5rem', fontWeight: '600' }}>Create Shipment</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: '0.25rem' }}>Add a new shipment for your customer</p>
      </div>

      {error && <div className="error-message">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="card mb-6">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Basic Information</h2>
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
              <label className="form-label">Shipment Type *</label>
              <select name="shipment_type" className="input" value={formData.shipment_type} onChange={handleChange} required>
                <option value="lcl_cfs">LCL/CFS</option>
                <option value="fcl">FCL (Full Container)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Reference Number *</label>
              <input
                type="text"
                name="reference_number"
                className="input"
                value={formData.reference_number}
                onChange={handleChange}
                placeholder="e.g., WMF-2024-001"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Container Number</label>
              <input
                type="text"
                name="container_number"
                className="input"
                value={formData.container_number}
                onChange={handleChange}
                placeholder="e.g., MSKU1234567"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Bill of Lading</label>
              <input
                type="text"
                name="bill_of_lading"
                className="input"
                value={formData.bill_of_lading}
                onChange={handleChange}
                placeholder="BOL number"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Origin</label>
              <input
                type="text"
                name="origin"
                className="input"
                value={formData.origin}
                onChange={handleChange}
                placeholder="e.g., Shanghai, China"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Destination</label>
              <input
                type="text"
                name="destination"
                className="input"
                value={formData.destination}
                onChange={handleChange}
                placeholder="e.g., Los Angeles, USA"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Pieces</label>
              <input
                type="number"
                name="pieces"
                className="input"
                value={formData.pieces}
                onChange={handleChange}
                placeholder="Number of pieces"
              />
            </div>
          </div>
          <div className="form-group mt-4">
            <label className="form-label">Description</label>
            <textarea
              name="description"
              className="input"
              value={formData.description}
              onChange={handleChange}
              rows={3}
              placeholder="Shipment description"
            />
          </div>
        </div>

        {formData.shipment_type === 'fcl' && (
          <div className="card mb-6">
            <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>FCL Container Details</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Vessel Name</label>
                <input type="text" name="vessel_name" className="input" value={formData.vessel_name} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Voyage Number</label>
                <input type="text" name="voyage_number" className="input" value={formData.voyage_number} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Port of Loading</label>
                <input type="text" name="port_of_loading" className="input" value={formData.port_of_loading} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Port of Discharge</label>
                <input type="text" name="port_of_discharge" className="input" value={formData.port_of_discharge} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Container Size</label>
                <select name="container_size" className="input" value={formData.container_size} onChange={handleChange}>
                  <option value="">Select size</option>
                  <option value="20">20ft</option>
                  <option value="40">40ft</option>
                  <option value="40HC">40ft High Cube</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Seal Number</label>
                <input type="text" name="seal_number" className="input" value={formData.seal_number} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Chassis Number</label>
                <input type="text" name="chassis_number" className="input" value={formData.chassis_number} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Consignee Name</label>
                <input type="text" name="consignee_name" className="input" value={formData.consignee_name} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Notify Party</label>
                <input type="text" name="notify_party" className="input" value={formData.notify_party} onChange={handleChange} />
              </div>
            </div>
          </div>
        )}

        {formData.shipment_type === 'lcl_cfs' && (
          <div className="card mb-6">
            <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>LCL/CFS Details</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Warehouse Location</label>
                <input type="text" name="warehouse_location" className="input" value={formData.warehouse_location} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label className="form-label">Arrival Date</label>
                <input type="date" name="arrival_date" className="input" value={formData.arrival_date} onChange={handleChange} />
              </div>
            </div>
          </div>
        )}

        <div className="card mb-6">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Additional Details</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="form-label">Weight (kg)</label>
              <input type="number" name="weight_kg" className="input" value={formData.weight_kg} onChange={handleChange} />
            </div>
            <div className="form-group">
              <label className="form-label">Volume (CBM)</label>
              <input type="number" name="volume_cbm" className="input" value={formData.volume_cbm} onChange={handleChange} />
            </div>
          </div>
          <div className="form-group mt-4">
            <label className="form-label">Notes</label>
            <textarea name="notes" className="input" value={formData.notes} onChange={handleChange} rows={3} />
          </div>
        </div>

        <div className="flex gap-4">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Creating...' : 'Create Shipment'}
          </button>
          <Link href="/vendor/shipments" className="btn btn-outline">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}