const express = require('express');
const router = express.Router();
const { body, query, validationResult } = require('express-validator');
const db = require('../utils/db');
const { authMiddleware } = require('../middleware/auth');

// All customer shipment routes require authentication
router.use(authMiddleware);

// Get shipments list with filters
router.get('/', [
  query('type').optional().isIn(['lcl_cfs', 'fcl']),
  query('status').optional(),
  query('search').optional().trim(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const { type, status, search, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const userId = req.userId;

    let whereClause = 'WHERE s.customer_id = $1';
    let params = [userId];
    let paramIndex = 2;

    if (type) {
      whereClause += ` AND s.shipment_type = $${paramIndex}`;
      params.push(type);
      paramIndex++;
    }

    if (status) {
      // Handle status filtering differently for LCL vs FCL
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

    if (search) {
      whereClause += ` AND (s.reference_number ILIKE $${paramIndex} OR s.container_number ILIKE $${paramIndex} OR s.bill_of_lading ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    // Get total count
    const countResult = await db.query(
      `SELECT COUNT(*) FROM shipments s ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    // Get shipments with tenant info
    const shipments = await db.query(
      `SELECT s.*, t.name as tenant_name, t.logo_url as tenant_logo
       FROM shipments s
       JOIN tenants t ON s.tenant_id = t.id
       ${whereClause}
       ORDER BY s.created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, parseInt(limit), offset]
    );

    res.json({
      success: true,
      data: shipments.rows,
      meta: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    console.error('Get shipments error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch shipments' } });
  }
});

// Get single shipment with tracking events
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const shipment = await db.query(
      `SELECT s.*, t.name as tenant_name, t.logo_url as tenant_logo, t.subdomain as tenant_subdomain
       FROM shipments s
       JOIN tenants t ON s.tenant_id = t.id
       WHERE s.id = $1 AND s.customer_id = $2`,
      [id, userId]
    );

    if (shipment.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'SHIPMENT_NOT_FOUND', message: 'Shipment not found' } });
    }

    // Get tracking events
    const events = await db.query(
      `SELECT te.*, u.first_name || ' ' || u.last_name as created_by_name
       FROM tracking_events te
       LEFT JOIN users u ON te.created_by = u.id
       WHERE te.shipment_id = $1
       ORDER BY te.event_timestamp DESC`,
      [id]
    );

    // Get milestone definitions for this shipment type
    const milestones = await db.query(
      `SELECT * FROM tracking_milestone_definitions
       WHERE shipment_type = $1
       ORDER BY display_order`,
      [shipment.rows[0].shipment_type]
    );

    // Get associated documents
    const documents = await db.query(
      `SELECT * FROM documents WHERE shipment_id = $1 ORDER BY created_at DESC`,
      [id]
    );

    // Get associated invoices
    const invoices = await db.query(
      `SELECT id, invoice_number, total_amount, status, due_date FROM invoices WHERE shipment_id = $1`,
      [id]
    );

    res.json({
      success: true,
      data: {
        ...shipment.rows[0],
        tracking_events: events.rows,
        milestones: milestones.rows,
        documents: documents.rows,
        invoices: invoices.rows
      }
    });
  } catch (err) {
    console.error('Get shipment error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch shipment' } });
  }
});

// Get tracking events for a shipment
router.get('/:id/events', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    // Verify shipment belongs to user
    const shipment = await db.query('SELECT id FROM shipments WHERE id = $1 AND customer_id = $2', [id, userId]);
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

module.exports = router;