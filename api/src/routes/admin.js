const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const db = require('../utils/db');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');

// All admin routes require super_admin role
router.use(authMiddleware);
router.use(roleMiddleware('super_admin'));

// Get all tenants
router.get('/tenants', async (req, res) => {
  try {
    const { page = 1, limit = 20, is_active } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let whereClause = '';
    let params = [];
    let paramIndex = 1;

    if (is_active !== undefined) {
      whereClause = `WHERE is_active = $${paramIndex}`;
      params.push(is_active === 'true');
      paramIndex++;
    }

    const countResult = await db.query(`SELECT COUNT(*) FROM tenants ${whereClause}`, params);
    const total = parseInt(countResult.rows[0].count);

    const tenants = await db.query(
      `SELECT * FROM tenants ${whereClause} ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, parseInt(limit), offset]
    );

    res.json({
      success: true,
      data: tenants.rows,
      meta: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) }
    });
  } catch (err) {
    console.error('Get tenants error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch tenants' } });
  }
});

// Create tenant
router.post('/tenants', [
  body('name').trim().notEmpty(),
  body('subdomain').trim().notEmpty().matches(/^[a-z0-9-]+$/),
  body('tenant_type').optional().isIn(['cfs', 'drayage', 'both'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: errors.array()[0].msg } });
    }

    const { name, subdomain, tenant_type = 'cfs', contact_email, contact_phone, address, website_url, portal_mode, logo_url } = req.body;
    const id = uuidv4();

    await db.query(
      `INSERT INTO tenants (id, name, subdomain, tenant_type, contact_email, contact_phone, address, website_url, portal_mode, logo_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [id, name, subdomain, tenant_type, contact_email, contact_phone, address, website_url, portal_mode || 'standalone', logo_url]
    );

    const tenant = await db.query('SELECT * FROM tenants WHERE id = $1', [id]);
    res.status(201).json({ success: true, data: tenant.rows[0] });
  } catch (err) {
    console.error('Create tenant error:', err);
    if (err.code === '23505') {
      return res.status(409).json({ success: false, error: { code: 'SUBDOMAIN_EXISTS', message: 'Subdomain already taken' } });
    }
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to create tenant' } });
  }
});

// Update tenant
router.put('/tenants/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, contact_email, contact_phone, address, website_url, portal_mode, logo_url, is_active, settings } = req.body;

    const tenant = await db.query('SELECT * FROM tenants WHERE id = $1', [id]);
    if (tenant.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'TENANT_NOT_FOUND', message: 'Tenant not found' } });
    }

    await db.query(
      `UPDATE tenants SET
        name = COALESCE($1, name),
        contact_email = COALESCE($2, contact_email),
        contact_phone = COALESCE($3, contact_phone),
        address = COALESCE($4, address),
        website_url = COALESCE($5, website_url),
        portal_mode = COALESCE($6, portal_mode),
        logo_url = COALESCE($7, logo_url),
        is_active = COALESCE($8, is_active),
        settings = COALESCE($9, settings)
      WHERE id = $10`,
      [name, contact_email, contact_phone, address, website_url, portal_mode, logo_url, is_active, settings, id]
    );

    const updated = await db.query('SELECT * FROM tenants WHERE id = $1', [id]);
    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    console.error('Update tenant error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to update tenant' } });
  }
});

// Get all users
router.get('/users', async (req, res) => {
  try {
    const { page = 1, limit = 20, role, tenant_id } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let whereClause = 'WHERE 1=1';
    let params = [];
    let paramIndex = 1;

    if (role) {
      whereClause += ` AND role = $${paramIndex}`;
      params.push(role);
      paramIndex++;
    }

    if (tenant_id) {
      whereClause += ` AND tenant_id = $${paramIndex}`;
      params.push(tenant_id);
      paramIndex++;
    }

    const countResult = await db.query(`SELECT COUNT(*) FROM users ${whereClause}`, params);
    const total = parseInt(countResult.rows[0].count);

    const users = await db.query(
      `SELECT id, email, first_name, last_name, role, company_name, tenant_id, is_active, last_login_at, created_at
       FROM users ${whereClause} ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
      [...params, parseInt(limit), offset]
    );

    res.json({
      success: true,
      data: users.rows,
      meta: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) }
    });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch users' } });
  }
});

// Update user
router.put('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { role, is_active } = req.body;

    const user = await db.query('SELECT * FROM users WHERE id = $1', [id]);
    if (user.rows.length === 0) {
      return res.status(404).json({ success: false, error: { code: 'USER_NOT_FOUND', message: 'User not found' } });
    }

    await db.query(
      `UPDATE users SET role = COALESCE($1, role), is_active = COALESCE($2, is_active) WHERE id = $3`,
      [role, is_active, id]
    );

    const updated = await db.query('SELECT id, email, first_name, last_name, role, company_name, tenant_id, is_active FROM users WHERE id = $1', [id]);
    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to update user' } });
  }
});

// Get platform analytics
router.get('/analytics', async (req, res) => {
  try {
    const tenantCount = await db.query('SELECT COUNT(*) FROM tenants WHERE is_active = true');
    const userCount = await db.query('SELECT COUNT(*) FROM users');
    const shipmentCount = await db.query('SELECT COUNT(*) FROM shipments');
    const invoiceStats = await db.query(
      `SELECT
        COUNT(*) as total_invoices,
        SUM(total_amount) as total_amount,
        SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END) as paid_amount,
        SUM(CASE WHEN status = 'overdue' THEN total_amount ELSE 0 END) as overdue_amount
       FROM invoices`
    );

    res.json({
      success: true,
      data: {
        tenants: parseInt(tenantCount.rows[0].count),
        users: parseInt(userCount.rows[0].count),
        shipments: parseInt(shipmentCount.rows[0].count),
        invoices: {
          total: parseInt(invoiceStats.rows[0].total_invoices),
          total_amount: parseFloat(invoiceStats.rows[0].total_amount || 0),
          paid_amount: parseFloat(invoiceStats.rows[0].paid_amount || 0),
          overdue_amount: parseFloat(invoiceStats.rows[0].overdue_amount || 0)
        }
      }
    });
  } catch (err) {
    console.error('Get analytics error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch analytics' } });
  }
});

module.exports = router;