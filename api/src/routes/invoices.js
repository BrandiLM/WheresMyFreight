const express = require('express');
const router = express.Router();
const { query, validationResult } = require('express-validator');
const db = require('../utils/db');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

// Get invoices list
router.get('/', [
  query('status').optional().isIn(['draft', 'sent', 'paid', 'overdue', 'cancelled']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: errors.array()[0].msg } });
    }

    const { status, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const userId = req.userId;

    let whereClause = 'WHERE i.customer_id = $1';
    let params = [userId];
    let paramIndex = 2;

    if (status) {
      whereClause += ` AND i.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    // Get total count
    const countResult = await db.query(
      `SELECT COUNT(*) FROM invoices i ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count);

    // Get invoices with tenant and shipment info
    const invoices = await db.query(
      `SELECT i.*, t.name as tenant_name, t.logo_url as tenant_logo,
              s.reference_number as shipment_ref, s.container_number
       FROM invoices i
       JOIN tenants t ON i.tenant_id = t.id
       LEFT JOIN shipments s ON i.shipment_id = s.id
       ${whereClause}
       ORDER BY i.created_at DESC
       LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, parseInt(limit), offset]
    );

    res.json({
      success: true,
      data: invoices.rows,
      meta: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    console.error('Get invoices error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch invoices' } });
  }
});

// Get single invoice
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const invoice = await db.query(
      `SELECT i.*, t.name as tenant_name, t.logo_url as tenant_logo, t.address as tenant_address,
              t.contact_email as tenant_email, t.contact_phone as tenant_phone,
              s.reference_number as shipment_ref, s.container_number,
              c.first_name as customer_first_name, c.last_name as customer_last_name,
              c.company_name as customer_company
       FROM invoices i
       JOIN tenants t ON i.tenant_id = t.id
       JOIN users c ON i.customer_id = c.id
       LEFT JOIN shipments s ON i.shipment_id = s.id
       WHERE i.id = $1 AND i.customer_id = $2`,
      [id, userId]
    );

    if (invoice.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'INVOICE_NOT_FOUND', message: 'Invoice not found' } });
    }

    res.json({ success: true, data: invoice.rows[0] });
  } catch (err) {
    console.error('Get invoice error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch invoice' } });
  }
});

// Download invoice PDF (placeholder - in production would generate actual PDF)
router.get('/:id/pdf', async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.userId;

    const invoice = await db.query(
      `SELECT i.*, t.name as tenant_name
       FROM invoices i
       JOIN tenants t ON i.tenant_id = t.id
       WHERE i.id = $1 AND i.customer_id = $2`,
      [id, userId]
    );

    if (invoice.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'INVOICE_NOT_FOUND', message: 'Invoice not found' } });
    }

    // In production, would generate PDF here using something like puppeteer or pdfkit
    // For now, return a message
    if (invoice.rows[0].pdf_url) {
      return res.json({ success: true, data: { pdf_url: invoice.rows[0].pdf_url } });
    }

    res.json({ success: false, error: { code: 'PDF_NOT_AVAILABLE', message: 'PDF not yet generated' } });
  } catch (err) {
    console.error('Get invoice PDF error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to get PDF' } });
  }
});

module.exports = router;