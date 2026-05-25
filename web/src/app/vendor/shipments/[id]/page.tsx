'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api, Shipment, TrackingEvent, Milestone } from '../../../../lib/api';

interface ShipmentDetail extends Shipment {
  tracking_events: TrackingEvent[];
  milestones: Milestone[];
}

export default function VendorShipmentDetailPage() {
  const { id } = useParams();
  const [shipment, setShipment] = useState<ShipmentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showEventForm, setShowEventForm] = useState(false);
  const [eventForm, setEventForm] = useState({ status: '', location: '', event_timestamp: '', notes: '' });
  const [submitting, setSubmitting] = useState(false);

  const fetchShipment = async () => {
    try {
      const response = await api.get<ShipmentDetail>(`/shipments/${id}`);
      if (response.success) {
        setShipment(response.data);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load shipment');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) fetchShipment();
  }, [id]);

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post(`/vendor/shipments/${id}/events`, {
        status: eventForm.status,
        location: eventForm.location,
        event_timestamp: eventForm.event_timestamp || new Date().toISOString(),
        notes: eventForm.notes,
      });
      setShowEventForm(false);
      setEventForm({ status: '', location: '', event_timestamp: '', notes: '' });
      fetchShipment();
    } catch (err: any) {
      alert(err.message || 'Failed to add event');
    } finally {
      setSubmitting(false);
    }
  };

  const formatDateTime = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: 'numeric', minute: '2-digit'
    });
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getStatusDisplay = (status: string | null | undefined) => {
    return status?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) || '—';
  };

  const getStatusClass = (status: string | null | undefined) => {
    if (!status) return '';
    return `status-badge status-${status}`;
  };

  if (loading) {
    return <div className="text-center" style={{ padding: '3rem' }}>Loading shipment details...</div>;
  }

  if (error || !shipment) {
    return <div className="error-message">{error || 'Shipment not found'}</div>;
  }

  const currentStatus = shipment.shipment_type === 'lcl_cfs' ? shipment.lcl_status : shipment.fcl_status;
  const completedEvents = shipment.tracking_events?.map(e => e.status) || [];

  // Get available statuses based on shipment type
  const availableStatuses = shipment.shipment_type === 'lcl_cfs'
    ? ['booked', 'received_at_cfs', 'stuffed', 'in_transit', 'arrived_at_cfs', 'stripped', 'customs_clearance', 'delivered']
    : ['booked', 'empty_picked_up', 'loaded_at_origin', 'gated_in', 'vessel_departed', 'vessel_arrived', 'discharged', 'gated_out', 'in_transit', 'delivered', 'empty_returned'];

  return (
    <div>
      <div className="mb-6">
        <Link href="/vendor/shipments" style={{ color: 'var(--primary)', textDecoration: 'none', fontSize: '0.875rem' }}>
          ← Back to Shipments
        </Link>
      </div>

      {/* Header */}
      <div className="card mb-6">
        <div className="flex justify-between items-start">
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: '600', marginBottom: '0.25rem' }}>
              {shipment.reference_number}
            </h1>
            <p style={{ color: 'var(--text-secondary)' }}>
              {shipment.shipment_type === 'lcl_cfs' ? 'LCL/CFS Shipment' : 'FCL Full Container'}
            </p>
          </div>
          <div className="flex gap-2">
            <span className={getStatusClass(currentStatus)} style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}>
              {getStatusDisplay(currentStatus)}
            </span>
            <button onClick={() => setShowEventForm(!showEventForm)} className="btn btn-primary">
              + Add Event
            </button>
          </div>
        </div>
      </div>

      {/* Add Event Form */}
      {showEventForm && (
        <div className="card mb-6" style={{ border: '2px solid var(--primary)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Add Tracking Event</h2>
          <form onSubmit={handleAddEvent}>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Status *</label>
                <select
                  className="input"
                  value={eventForm.status}
                  onChange={(e) => setEventForm({ ...eventForm, status: e.target.value })}
                  required
                >
                  <option value="">Select Status</option>
                  {availableStatuses.map(status => (
                    <option key={status} value={status}>{status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Location</label>
                <input
                  type="text"
                  className="input"
                  value={eventForm.location}
                  onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                  placeholder="e.g., WTCFS Newark"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Event Date/Time</label>
                <input
                  type="datetime-local"
                  className="input"
                  value={eventForm.event_timestamp}
                  onChange={(e) => setEventForm({ ...eventForm, event_timestamp: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Notes</label>
                <input
                  type="text"
                  className="input"
                  value={eventForm.notes}
                  onChange={(e) => setEventForm({ ...eventForm, notes: e.target.value })}
                  placeholder="Optional notes"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Adding...' : 'Add Event'}
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setShowEventForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-2 gap-6 mb-6">
        {/* Shipment Info */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Shipment Details</h2>
          <div className="grid grid-cols-2 gap-4" style={{ fontSize: '0.875rem' }}>
            <div><span style={{ color: 'var(--text-secondary)' }}>Customer</span></div>
            <div style={{ fontWeight: '500' }}>{(shipment as any).customer_name || '—'}</div>

            {shipment.container_number && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Container</span></div>
                <div style={{ fontWeight: '500' }}>{shipment.container_number}</div>
              </>
            )}
            {shipment.bill_of_lading && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Bill of Lading</span></div>
                <div style={{ fontWeight: '500' }}>{shipment.bill_of_lading}</div>
              </>
            )}
            {shipment.vessel_name && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Vessel</span></div>
                <div style={{ fontWeight: '500' }}>{shipment.vessel_name}</div>
              </>
            )}
            {shipment.port_of_loading && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Port of Loading</span></div>
                <div style={{ fontWeight: '500' }}>{shipment.port_of_loading}</div>
              </>
            )}
            {shipment.port_of_discharge && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Port of Discharge</span></div>
                <div style={{ fontWeight: '500' }}>{shipment.port_of_discharge}</div>
              </>
            )}
            {shipment.origin && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Origin</span></div>
                <div style={{ fontWeight: '500' }}>{shipment.origin}</div>
              </>
            )}
            {shipment.destination && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Destination</span></div>
                <div style={{ fontWeight: '500' }}>{shipment.destination}</div>
              </>
            )}
            {shipment.arrival_date && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Arrival Date</span></div>
                <div style={{ fontWeight: '500' }}>{formatDate(shipment.arrival_date)}</div>
              </>
            )}
            {shipment.delivery_date && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Delivery Date</span></div>
                <div style={{ fontWeight: '500' }}>{formatDate(shipment.delivery_date)}</div>
              </>
            )}
          </div>
        </div>

        {/* Timeline */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Tracking Milestones</h2>
          <div style={{ position: 'relative' }}>
            {shipment.milestones?.map((milestone, index) => {
              const isCompleted = completedEvents.includes(milestone.milestone_key);
              const event = shipment.tracking_events?.find(e => e.status === milestone.milestone_key);
              return (
                <div key={milestone.id} style={{ display: 'flex', gap: '1rem', paddingBottom: index < shipment.milestones.length - 1 ? '1.5rem' : 0 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div style={{
                      width: '16px',
                      height: '16px',
                      borderRadius: '50%',
                      background: isCompleted ? 'var(--success)' : 'var(--border)',
                      border: isCompleted ? 'none' : '2px solid var(--secondary)',
                      flexShrink: 0
                    }} />
                    {index < shipment.milestones.length - 1 && (
                      <div style={{
                        width: '2px',
                        flex: 1,
                        minHeight: '40px',
                        background: isCompleted ? 'var(--success)' : 'var(--border)',
                        marginTop: '4px'
                      }} />
                    )}
                  </div>
                  <div style={{ flex: 1, paddingBottom: '0.5rem' }}>
                    <div style={{ fontWeight: isCompleted ? '500' : '400', color: isCompleted ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                      {milestone.display_name}
                    </div>
                    {event && (
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.125rem' }}>
                        {formatDateTime(event.event_timestamp)}
                        {event.location && ` • ${event.location}`}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Event History */}
      <div className="card">
        <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Event History</h2>
        {shipment.tracking_events && shipment.tracking_events.length > 0 ? (
          <div>
            {shipment.tracking_events.map((event, index) => (
              <div key={event.id} style={{
                display: 'flex',
                gap: '1rem',
                padding: '0.75rem 0',
                borderBottom: index < shipment.tracking_events.length - 1 ? '1px solid var(--border)' : 'none'
              }}>
                <div style={{ minWidth: '150px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  {formatDateTime(event.event_timestamp)}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: '500' }}>{event.status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</div>
                  {event.location && <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{event.location}</div>}
                  {event.notes && <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>{event.notes}</div>}
                  {event.created_by_name && <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>By: {event.created_by_name}</div>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '2rem' }}>
            No tracking events yet
          </div>
        )}
      </div>
    </div>
  );
}