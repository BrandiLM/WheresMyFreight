const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const db = require('../utils/db');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');

// All vendor routes require vendor role
router.use(authMiddleware);
router.use(roleMiddleware('vendor_user', 'vendor_admin', 'super_admin'));

// Get vendor dashboard stats
router.get('/dashboard', async (req, res) => {
  try {
    const tenantId = req.tenantId;

    // Get shipment counts by status
    const shipmentStats = await db.query(
      `SELECT
        shipment_type,
        lcl_status as status,
        COUNT(*) as count
       FROM shipments
       WHERE tenant_id = $1 AND lcl_status IS NOT NULL
       GROUP BY shipment_type, lcl_status
       UNION ALL
       SELECT
        shipment_type,
        fcl_status as status,
        COUNT(*) as count
       FROM shipments
       WHERE tenant_id = $1 AND fcl_status IS NOT NULL
       GROUP BY shipment_type, fcl_status`,
      [tenantId]
    );

    // Get recent shipments
    const recentShipments = await db.query(
      `SELECT s.id, s.reference_number, s.container_number, s.shipment_type,
              s.lcl_status, s.fcl_status, s.origin, s.destination,
              s.arrival_date, s.delivery_date, u.first_name || ' ' || u.last_name as customer_name
       FROM shipments s
       JOIN users u ON s.customer_id = u.id
       WHERE s.tenant_id = $1
       ORDER BY s.created_at DESC
       LIMIT 10`,
      [tenantId]
    );

    // Get invoice stats
    const invoiceStats = await db.query(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'sent' THEN total_amount ELSE 0 END) as pending_amount,
        SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as paid_amount,
        SUM(CASE WHEN status = 'overdue' THEN total_amount ELSE 0 END) as overdue_amount
       FROM invoices
       WHERE tenant_id = $1`,
      [tenantId]
    );

    // Get pending arrivals (next 7 days)
    const pendingArrivals = await db.query(
      `SELECT s.id, s.reference_number, s.container_number, s.arrival_date,
              s.shipment_type, s.warehouse_location
       FROM shipments s
       WHERE s.tenant_id = $1
         AND s.arrival_date >= CURRENT_DATE
         AND s.arrival_date <= CURRENT_DATE + INTERVAL '7 days'
       ORDER BY s.arrival_date ASC
       LIMIT 10`,
      [tenantId]
    );

    // Aggregate stats
    const stats = {
      pending_bookings: 0,
      in_transit: 0,
      arrived: 0,
      delivered: 0,
      total_revenue: 0,
      pending_invoices: 0,
      overdue_invoices: 0
    };

    shipmentStats.rows.forEach(row => {
      if (row.status === 'pending' || row.status === 'booked') {
        stats.pending_bookings += parseInt(row.count);
      } else if (row.status === 'in_transit' || row.status === 'gated_in' || row.status === 'gated_out') {
        stats.in_transit += parseInt(row.count);
      } else if (row.status === 'arrived_at_cfs' || row.status === 'discharged') {
        stats.arrived += parseInt(row.count);
      } else if (row.status === 'delivered') {
        stats.delivered += parseInt(row.count);
      }
    });

    stats.pending_invoices = parseFloat(invoiceStats.rows[0].pending_amount || 0);
    stats.paid_invoices = parseFloat(invoiceStats.rows[0].paid_amount || 0);
    stats.overdue_invoices = parseFloat(invoiceStats.rows[0].overdue_amount || 0);
    stats.total_revenue = stats.paid_invoices;

    res.json({
      success: true,
      data: {
        stats,
        recent_shipments: recentShipments.rows,
        pending_arrivals: pendingArrivals.rows
      }
    });
  } catch (err) {
    console.error('Vendor dashboard error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch dashboard' } });
  }
});

// Get vendor shipments
router.get('/shipments', [
  query('type').optional().isIn(['lcl_cfs', 'fcl']),
  query('status').optional(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const { type, status, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const tenantId = req.tenantId;

    let whereClause = 'WHERE s.tenant_id = $1';
    let params = [tenantId];
    let paramIndex = 2;

    if (type) {
      whereClause += ` AND s.shipment_type = $${paramIndex}`;
      params.push(type);
      paramIndex++;
    }

    if (status) {
      if (type === 'lcl_cfs') {
        whereClause += ` AND s.lcl_status = $${paramIndex}`;
      } else if (type === 'fcl') {
        whereClause += ` AND s.fcl_status = $${paramIndex}`;
      } else {
        whereClause += ` AND (s.lcl_status = $${paramIndex} OR s.fcl_status = $${paramIndex})`;
      }
      params.push(status);
      paramIndex++;
    }

    const countResult = await db.query(
      `SELECT COUNT(*) FROM shipments s ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    const shipments = await db.query(
      `SELECT s.*, u.first_name || ' ' || u.last_name as customer_name, u.email as customer_email
       FROM shipments s
       JOIN users u ON s.customer_id = u.id
       ${whereClause}
       ORDER BY s.created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, parseInt(limit), offset]
    );

    res.json({
      success: true,
      data: shipments.rows,
      meta: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) }
    });
  } catch (err) {
    console.error('Get vendor shipments error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch shipments' } });
  }
});

// Create shipment
router.post('/shipments', [
  body('customer_id').isUUID(),
  body('shipment_type').isIn(['lcl_cfs', 'fcl']),
  body('reference_number').trim().notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: errors.array()[0].msg } });
    }

    const tenantId = req.tenantId;
    const {
      customer_id, shipment_type, reference_number, container_number, bill_of_lading,
      origin, destination, description, weight_kg, volume_cbm, pieces,
      vessel_name, voyage_number, port_of_loading, port_of_discharge, container_size,
      seal_number, chassis_number, consignee_name, notify_party, pod_cutoff, cy_cutoff,
      warehouse_location, stuff_date, stripping_date, notes
    } = req.body;

    const id = uuidv4();
    const lclStatus = shipment_type === 'lcl_cfs' ? 'pending' : null;
    const fclStatus = shipment_type === 'fcl' ? 'pending' : null;

    await db.query(
      `INSERT INTO shipments (
        id, tenant_id, customer_id, shipment_type, reference_number, container_number, bill_of_lading,
        origin, destination, description, weight_kg, volume_cbm, pieces, notes,
        vessel_name, voyage_number, port_of_loading, port_of_discharge, container_size,
        seal_number, chassis_number, consignee_name, notify_party, pod_cutoff, cy_cutoff,
        warehouse_location, stuff_date, stripping_date, lcl_status, fcl_status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30)`,
      [
        id, tenantId, customer_id, shipment_type, reference_number, container_number, bill_of_lading,
        origin, destination, description, weight_kg, volume_cbm, pieces, notes,
        vessel_name, voyage_number, port_of_loading, port_of_discharge, container_size,
        seal_number, chassis_number, consignee_name, notify_party, pod_cutoff, cy_cutoff,
        warehouse_location, stuff_date, stripping_date, lclStatus, fclStatus
      ]
    );

    const shipment = await db.query('SELECT * FROM shipments WHERE id = $1', [id]);
    res.status(201).json({ success: true, data: shipment.rows[0] });
  } catch (err) {
    console.error('Create shipment error:', err);
    if (err.code === '23505') {
      return res.status(409).json({ success: false, error: { code: 'DUPLICATE_REFERENCE', message: 'Reference number already exists' } });
    }
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to create shipment' } });
  }
});

// Update shipment
router.put('/shipments/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId;

    const shipment = await db.query('SELECT * FROM shipments WHERE id = $1 AND tenant_id = $2', [id, tenantId]);
    if (shipment.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'SHIPMENT_NOT_FOUND', message: 'Shipment not found' } });
    }

    const {
      lcl_status, fcl_status, arrival_date, arrival_time, delivery_date,
      warehouse_location, stuff_date, stripping_date, notes
    } = req.body;

    await db.query(
      `UPDATE shipments SET
        lcl_status = COALESCE($1, lcl_status),
        fcl_status = COALESCE($2, fcl_status),
        arrival_date = COALESCE($3, arrival_date),
        arrival_time = COALESCE($4, arrival_time),
        delivery_date = COALESCE($5, delivery_date),
        warehouse_location = COALESCE($6, warehouse_location),
        stuff_date = COALESCE($7, stuff_date),
        stripping_date = COALESCE($8, stripping_date),
        notes = COALESCE($9, notes)
      WHERE id = $10`,
      [lcl_status, fcl_status, arrival_date, arrival_time, delivery_date, warehouse_location, stuff_date, stripping_date, notes, id]
    );

    const updated = await db.query('SELECT * FROM shipments WHERE id = $1', [id]);
    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    console.error('Update shipment error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to update shipment' } });
  }
});

// Add tracking event
router.post('/shipments/:id/events', [
  body('status').trim().notEmpty(),
  body('location').optional().trim(),
  body('event_timestamp').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: errors.array()[0].msg } });
    }

    const { id } = req.params;
    const tenantId = req.tenantId;
    const { status, location, event_timestamp, notes } = req.body;

    // Verify shipment belongs to tenant
    const shipment = await db.query('SELECT id, shipment_type FROM shipments WHERE id = $1 AND tenant_id = $2', [id, tenantId]);
    if (shipment.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'SHIPMENT_NOT_FOUND', message: 'Shipment not found' } });
    }

    const eventId = uuidv4();
    const timestamp = event_timestamp || new Date().toISOString();

    await db.query(
      `INSERT INTO tracking_events (id, shipment_id, tenant_id, status, location, event_timestamp, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [eventId, id, tenantId, status, location, timestamp, notes, req.userId]
    );

    // Update shipment status based on event
    const shipmentType = shipment.rows[0].shipment_type;
    if (shipmentType === 'lcl_cfs') {
      await db.query('UPDATE shipments SET lcl_status = $1 WHERE id = $2', [status, id]);
    } else {
      await db.query('UPDATE shipments SET fcl_status = $1 WHERE id = $2', [status, id]);
    }

    const event = await db.query('SELECT * FROM tracking_events WHERE id = $1', [eventId]);
    res.status(201).json({ success: true, data: event.rows[0] });
  } catch (err) {
    console.error('Add tracking event error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to add tracking event' } });
  }
});

// Get tracking events
router.get('/shipments/:id/events', async (req, res) => {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId;

    const shipment = await db.query('SELECT id FROM shipments WHERE id = $1 AND tenant_id = $2', [id, tenantId]);
    if (shipment.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'SHIPMENT_NOT_FOUND', message: 'Shipment not found' } });
    }

    const events = await db.query(
      `SELECT te.*, u.first_name || ' ' || u.last_name as created_by_name
       FROM tracking_events te
       LEFT JOIN users u ON te.created_by = u.id
       WHERE te.shipment_id = $1
       ORDER BY te.event_timestamp DESC`,
      [id]
    );

    res.json({ success: true, data: events.rows });
  } catch (err) {
    console.error('Get tracking events error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch tracking events' } });
  }
});

// Create invoice
router.post('/invoices', [
  body('customer_id').isUUID(),
  body('invoice_number').trim().notEmpty(),
  body('amount').isFloat({ min: 0 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: errors.array()[0].msg } });
    }

    const tenantId = req.tenantId;
    const { customer_id, shipment_id, invoice_number, amount, tax_amount, due_date, line_items, notes } = req.body;
    const total_amount = (parseFloat(amount) + parseFloat(tax_amount || 0)).toFixed(2);

    const id = uuidv4();
    await db.query(
      `INSERT INTO invoices (id, tenant_id, customer_id, shipment_id, invoice_number, amount, tax_amount, total_amount, due_date, line_items, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [id, tenantId, customer_id, shipment_id, invoice_number, amount, tax_amount || 0, total_amount, due_date, JSON.stringify(line_items || []), notes]
    );

    const invoice = await db.query('SELECT * FROM invoices WHERE id = $1', [id]);
    res.status(201).json({ success: true, data: invoice.rows[0] });
  } catch (err) {
    console.error('Create invoice error:', err);
    if (err.code === '23505') {
      return res.status(409).json({ success: false, error: { code: 'DUPLICATE_INVOICE', message: 'Invoice number already exists' } });
    }
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to create invoice' } });
  }
});

// Get vendor invoices
router.get('/invoices', async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const { page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const countResult = await db.query('SELECT COUNT(*) FROM invoices WHERE tenant_id = $1', [tenantId]);
    const total = parseInt(countResult.rows[0].count);

    const invoices = await db.query(
      `SELECT i.*, u.first_name || ' ' || u.last_name as customer_name, u.email as customer_email,
              s.reference_number as shipment_ref
       FROM invoices i
       JOIN users u ON i.customer_id = u.id
       LEFT JOIN shipments s ON i.shipment_id = s.id
       WHERE i.tenant_id = $1
       ORDER BY i.created_at DESC
       LIMIT $2 OFFSET $3`,
      [tenantId, parseInt(limit), offset]
    );

    res.json({
      success: true,
      data: invoices.rows,
      meta: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) }
    });
  } catch (err) {
    console.error('Get vendor invoices error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch invoices' } });
  }
});

// Update invoice
router.put('/invoices/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const tenantId = req.tenantId;
    const { status, paid_date } = req.body;

    const invoice = await db.query('SELECT * FROM invoices WHERE id = $1 AND tenant_id = $2', [id, tenantId]);
    if (invoice.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'INVOICE_NOT_FOUND', message: 'Invoice not found' } });
    }

    await db.query(
      `UPDATE invoices SET status = COALESCE($1, status), paid_date = COALESCE($2, paid_date) WHERE id = $3`,
      [status, paid_date, id]
    );

    const updated = await db.query('SELECT * FROM invoices WHERE id = $1', [id]);
    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    console.error('Update invoice error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to update invoice' } });
  }
});

// Get tenant customers
router.get('/customers', async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const customers = await db.query(
      `SELECT DISTINCT u.id, u.email, u.first_name, u.last_name, u.company_name, u.created_at
       FROM users u
       JOIN shipments s ON s.customer_id = u.id
       WHERE s.tenant_id = $1
       ORDER BY u.created_at DESC`,
      [tenantId]
    );
    res.json({ success: true, data: customers.rows });
  } catch (err) {
    console.error('Get customers error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch customers' } });
  }
});

module.exports = router;