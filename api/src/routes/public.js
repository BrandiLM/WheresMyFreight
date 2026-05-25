const express = require('express');
const router = express.Router();
const db = require('../utils/db');

// Public tracking - no auth required
// GET /api/v1/track/public/:reference

router.get('/public/:reference', async (req, res) => {
  try {
    const { reference } = req.params;

    // Look up shipment by reference number
    const shipment = await db.query(
      `SELECT s.id, s.reference_number, s.container_number, s.shipment_type,
              s.lcl_status, s.fcl_status, s.origin, s.destination,
              s.arrival_date, s.delivery_date, s.vessel_name, s.port_of_discharge,
              t.name as tenant_name, t.logo_url as tenant_logo
       FROM shipments s
       JOIN tenants t ON s.tenant_id = t.id
       WHERE s.reference_number = $1 OR s.container_number = $1`,
      [reference]
    );

    if (shipment.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'SHIPMENT_NOT_FOUND', message: 'Shipment not found' }
      });
    }

    const s = shipment.rows[0];

    // Get latest tracking events
    const events = await db.query(
      `SELECT status, location, event_timestamp, notes
       FROM tracking_events
       WHERE shipment_id = $1
       ORDER BY event_timestamp DESC
       LIMIT 10`,
      [s.id]
    );

    // Get milestone definitions for timeline
    const milestones = await db.query(
      `SELECT milestone_key, display_name, display_order, is_terminal, icon
       FROM tracking_milestone_definitions
       WHERE shipment_type = $1
       ORDER BY display_order`,
      [s.shipment_type]
    );

    // Determine current status display
    const currentStatus = s.shipment_type === 'lcl_cfs' ? s.lcl_status : s.fcl_status;

    // Get completed milestones based on tracking events
    const completedMilestones = events.rows.map(e => e.status);

    // Get latest event
    const latestEvent = events.rows[0] || null;

    res.json({
      success: true,
      data: {
        reference_number: s.reference_number,
        container_number: s.container_number,
        shipment_type: s.shipment_type,
        current_status: currentStatus,
        origin: s.origin,
        destination: s.destination,
        vessel_name: s.vessel_name,
        port_of_discharge: s.port_of_discharge,
        arrival_date: s.arrival_date,
        delivery_date: s.delivery_date,
        tenant_name: s.tenant_name,
        tenant_logo: s.tenant_logo,
        milestones: milestones.rows.map(m => ({
          ...m,
          completed: completedMilestones.includes(m.milestone_key),
          event: events.rows.find(e => e.status === m.milestone_key)
        })),
        latest_event: latestEvent ? {
          status: latestEvent.status,
          location: latestEvent.location,
          timestamp: latestEvent.event_timestamp,
          notes: latestEvent.notes
        } : null
      }
    });
  } catch (err) {
    console.error('Public tracking error:', err);
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to fetch tracking information' }
    });
  }
});

module.exports = router;