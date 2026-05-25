'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api, Shipment, TrackingEvent, Milestone } from '../../../../lib/api';

interface ShipmentDetail extends Shipment {
  tracking_events: TrackingEvent[];
  milestones: Milestone[];
}

export default function ShipmentDetailPage() {
  const { id } = useParams();
  const [shipment, setShipment] = useState<ShipmentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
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

    if (id) fetchShipment();
  }, [id]);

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

  return (
    <div>
      <div className="mb-6">
        <Link href="/customer/shipments" style={{ color: 'var(--primary)', textDecoration: 'none', fontSize: '0.875rem' }}>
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
              {shipment.tenant_name && ` • ${shipment.tenant_name}`}
            </p>
          </div>
          <span className={getStatusClass(currentStatus)} style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}>
            {getStatusDisplay(currentStatus)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 mb-6">
        {/* Shipment Info */}
        <div className="card">
          <h2 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1rem' }}>Shipment Details</h2>
          <div className="grid grid-cols-2 gap-4" style={{ fontSize: '0.875rem' }}>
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
            {shipment.voyage_number && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Voyage</span></div>
                <div style={{ fontWeight: '500' }}>{shipment.voyage_number}</div>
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
            {shipment.weight_kg && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Weight</span></div>
                <div style={{ fontWeight: '500' }}>{shipment.weight_kg} kg</div>
              </>
            )}
            {shipment.pieces && (
              <>
                <div><span style={{ color: 'var(--text-secondary)' }}>Pieces</span></div>
                <div style={{ fontWeight: '500' }}>{shipment.pieces}</div>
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
                      width: '12px',
                      height: '12px',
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

      {/* Tracking Events History */}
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
                <div style={{ minWidth: '120px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  {formatDateTime(event.event_timestamp)}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: '500' }}>{event.status}</div>
                  {event.location && <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{event.location}</div>}
                  {event.notes && <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>{event.notes}</div>}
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