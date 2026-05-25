'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api } from '../lib/api';

interface TrackingResult {
  reference_number: string;
  container_number?: string;
  shipment_type: 'lcl_cfs' | 'fcl';
  current_status: string;
  origin: string;
  destination: string;
  vessel_name?: string;
  port_of_discharge?: string;
  arrival_date?: string;
  delivery_date?: string;
  tenant_name: string;
  tenant_logo?: string;
  milestones: Array<{
    milestone_key: string;
    display_name: string;
    display_order: number;
    is_terminal: boolean;
    completed: boolean;
    event?: {
      status: string;
      location: string;
      timestamp: string;
      notes: string;
    };
  }>;
  latest_event?: {
    status: string;
    location: string;
    timestamp: string;
    notes: string;
  } | null;
}

type TrackState = 'idle' | 'searching' | 'found' | 'not_found' | 'error';

export default function PublicTrackingPage() {
  const [reference, setReference] = useState('');
  const [state, setState] = useState<TrackState>('idle');
  const [result, setResult] = useState<TrackingResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reference.trim()) return;

    setState('searching');
    setErrorMessage('');

    try {
      const response = await api.get<{ success: boolean; data: TrackingResult }>(`/track/public/${encodeURIComponent(reference)}`);
      if (response.success && response.data) {
        setResult(response.data);
        setState('found');
      } else {
        setState('not_found');
      }
    } catch (err: any) {
      if (err.message?.includes('not found') || err.message?.includes('SHIPMENT_NOT_FOUND')) {
        setState('not_found');
      } else {
        setErrorMessage(err.message || 'An error occurred while tracking');
        setState('error');
      }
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
    return status?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Unknown';
  };

  const getStatusClass = (status: string | null | undefined) => {
    if (!status) return '';
    return `status-badge status-${status}`;
  };

  const LCL_MILESTONES = ['booked', 'received_at_cfs', 'stuffed', 'in_transit', 'arrived_at_cfs', 'stripped', 'customs_clearance', 'delivered'];
  const FCL_MILESTONES = ['booked', 'empty_picked_up', 'loaded_at_origin', 'gated_in', 'vessel_departed', 'vessel_arrived', 'discharged', 'gated_out', 'in_transit', 'delivered', 'empty_returned'];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--background)' }}>
      {/* Header */}
      <header style={{ background: 'white', borderBottom: '1px solid var(--border)', padding: '1rem 0' }}>
        <div className="container">
          <div className="flex items-center justify-between">
            <div style={{ fontSize: '1.25rem', fontWeight: '600', color: 'var(--primary)' }}>
              Where&apos;s My Freight?
            </div>
            <Link href="/login" style={{ color: 'var(--primary)', textDecoration: 'none', fontSize: '0.875rem' }}>
              Customer Login →
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Search */}
      <section style={{ background: 'linear-gradient(135deg, var(--primary) 0%, #1e3a8a 100%)', padding: '4rem 0', color: 'white' }}>
        <div className="container text-center">
          <h1 style={{ fontSize: '2rem', fontWeight: '600', marginBottom: '0.5rem' }}>
            Track Your Shipment
          </h1>
          <p style={{ opacity: 0.9, marginBottom: '2rem' }}>
            Enter your reference number or container number to track your freight
          </p>
          <form onSubmit={handleSearch} style={{ maxWidth: '500px', margin: '0 auto' }}>
            <div className="flex gap-2">
              <input
                type="text"
                className="input"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Enter reference or container number"
                style={{ flex: 1, fontSize: '1rem', padding: '0.75rem' }}
              />
              <button type="submit" className="btn" style={{ background: 'white', color: 'var(--primary)', fontWeight: '600', padding: '0.75rem 1.5rem' }} disabled={state === 'searching'}>
                {state === 'searching' ? 'Searching...' : 'Track'}
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Results */}
      <section style={{ padding: '3rem 0' }}>
        <div className="container" style={{ maxWidth: '800px' }}>
          {/* Idle State */}
          {state === 'idle' && (
            <div className="text-center" style={{ color: 'var(--text-secondary)', padding: '2rem' }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📦</div>
              <p>Enter a reference number above to track your shipment</p>
            </div>
          )}

          {/* Loading State */}
          {state === 'searching' && (
            <div className="text-center" style={{ padding: '3rem' }}>
              <div style={{ fontSize: '2rem', marginBottom: '1rem' }}>⏳</div>
              <p style={{ color: 'var(--text-secondary)' }}>Searching for your shipment...</p>
            </div>
          )}

          {/* Not Found State */}
          {state === 'not_found' && (
            <div className="card text-center" style={{ padding: '3rem' }}>
              <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🔍</div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: '600', marginBottom: '0.5rem' }}>Shipment Not Found</h2>
              <p style={{ color: 'var(--text-secondary)' }}>We couldn&apos;t find a shipment with that reference number.</p>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: '1rem' }}>
                Please check your reference number and try again, or contact your vendor for assistance.
              </p>
              <button onClick={() => setState('idle')} className="btn btn-primary mt-4">
                Try Again
              </button>
            </div>
          )}

          {/* Error State */}
          {state === 'error' && (
            <div className="card" style={{ padding: '2rem' }}>
              <div className="error-message">{errorMessage}</div>
              <button onClick={() => setState('idle')} className="btn btn-primary mt-4">
                Try Again
              </button>
            </div>
          )}

          {/* Found State */}
          {state === 'found' && result && (
            <div>
              {/* Status Header */}
              <div className="card mb-6" style={{ background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)' }}>
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
                      {result.tenant_name}
                    </div>
                    <h2 style={{ fontSize: '1.5rem', fontWeight: '600' }}>
                      {result.reference_number}
                    </h2>
                    {result.container_number && (
                      <p style={{ color: 'var(--text-secondary)' }}>Container: {result.container_number}</p>
                    )}
                  </div>
                  <span className={getStatusClass(result.current_status)} style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}>
                    {getStatusDisplay(result.current_status)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-4" style={{ fontSize: '0.875rem' }}>
                  <div>
                    <div style={{ color: 'var(--text-secondary)' }}>Origin</div>
                    <div style={{ fontWeight: '500' }}>{result.origin || '—'}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-secondary)' }}>Destination</div>
                    <div style={{ fontWeight: '500' }}>{result.destination || '—'}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-secondary)' }}>Shipment Type</div>
                    <div style={{ fontWeight: '500' }}>{result.shipment_type === 'lcl_cfs' ? 'LCL/CFS' : 'FCL'}</div>
                  </div>
                </div>
              </div>

              {/* Latest Event */}
              {result.latest_event && (
                <div className="card mb-6" style={{ background: 'var(--card-bg)', borderLeft: '4px solid var(--primary)' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                    Latest Update
                  </div>
                  <div style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                    {getStatusDisplay(result.latest_event.status)}
                  </div>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                    {formatDateTime(result.latest_event.timestamp)}
                    {result.latest_event.location && ` • ${result.latest_event.location}`}
                  </div>
                  {result.latest_event.notes && (
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                      {result.latest_event.notes}
                    </div>
                  )}
                </div>
              )}

              {/* Tracking Timeline */}
              <div className="card">
                <h3 style={{ fontSize: '1rem', fontWeight: '600', marginBottom: '1.5rem' }}>Tracking Timeline</h3>
                <div style={{ position: 'relative' }}>
                  {result.milestones.map((milestone, index) => {
                    const isCompleted = milestone.completed;
                    const isLast = index === result.milestones.length - 1;
                    return (
                      <div key={milestone.milestone_key} style={{
                        display: 'flex',
                        gap: '1rem',
                        paddingBottom: !isLast ? '1.5rem' : 0
                      }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                          <div style={{
                            width: '20px',
                            height: '20px',
                            borderRadius: '50%',
                            background: isCompleted ? 'var(--success)' : 'var(--border)',
                            border: isCompleted ? 'none' : '2px solid var(--secondary)',
                            flexShrink: 0
                          }} />
                          {!isLast && (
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
                          {milestone.event && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.125rem' }}>
                              {formatDateTime(milestone.event.timestamp)}
                              {milestone.event.location && ` • ${milestone.event.location}`}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="text-center mt-6" style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
                <p>Track more shipments and manage invoices</p>
                <Link href="/login" className="btn btn-primary mt-4">
                  Customer Login
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer style={{ background: 'var(--card-bg)', borderTop: '1px solid var(--border)', padding: '2rem 0', marginTop: '2rem' }}>
        <div className="container text-center" style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
          <p>Powered by Where&apos;s My Freight?</p>
        </div>
      </footer>
    </div>
  );
}