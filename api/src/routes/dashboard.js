const express = require('express');
const router = express.Router();
const db = require('../utils/db');
const { authMiddleware } = require('../middleware/auth');

router.use(authMiddleware);

// Get customer dashboard stats
router.get('/', async (req, res) => {
  try {
    const userId = req.userId;

    // Get counts by status
    const statusCounts = await db.query(
      `SELECT
        shipment_type,
        lcl_status as status,
        COUNT(*) as count
       FROM shipments
       WHERE customer_id = $1 AND lcl_status IS NOT NULL
       GROUP BY shipment_type, lcl_status
       UNION ALL
       SELECT
        shipment_type,
        fcl_status as status,
        COUNT(*) as count
       FROM shipments
       WHERE customer_id = $1 AND fcl_status IS NOT NULL
       GROUP BY shipment_type, fcl_status`,
      [userId]
    );

    // Get recent shipments
    const recentShipments = await db.query(
      `SELECT s.id, s.reference_number, s.container_number, s.shipment_type,
              s.lcl_status, s.fcl_status, s.origin, s.destination,
              s.arrival_date, s.delivery_date, t.name as tenant_name
       FROM shipments s
       JOIN tenants t ON s.tenant_id = t.id
       WHERE s.customer_id = $1
       ORDER BY s.created_at DESC
       LIMIT 5`,
      [userId]
    );

    // Get pending invoices total
    const invoiceStats = await db.query(
      `SELECT
        COUNT(*) as total_invoices,
        SUM(CASE WHEN status = 'sent' THEN total_amount ELSE 0 END) as pending_amount,
        SUM(CASE WHEN status = 'overdue' THEN total_amount ELSE 0 END) as overdue_amount
       FROM invoices
       WHERE customer_id = $1`,
      [userId]
    );

    // Get upcoming arrivals
    const upcomingArrivals = await db.query(
      `SELECT s.id, s.reference_number, s.container_number, s.arrival_date,
              s.shipment_type, t.name as tenant_name
       FROM shipments s
       JOIN tenants t ON s.tenant_id = t.id
       WHERE s.customer_id = $1
         AND s.arrival_date >= CURRENT_DATE
         AND s.arrival_date <= CURRENT_DATE + INTERVAL '7 days'
       ORDER BY s.arrival_date ASC
       LIMIT 5`,
      [userId]
    );

    // Aggregate stats
    const stats = {
      in_transit: 0,
      arrived: 0,
      delivered: 0,
      total_shipments: 0,
      pending_invoices: 0,
      overdue_invoices: 0
    };

    statusCounts.rows.forEach(row => {
      if (row.status === 'in_transit' || row.status === 'gated_in' || row.status === 'gated_out') {
        stats.in_transit += parseInt(row.count);
      } else if (row.status === 'arrived_at_cfs' || row.status === 'discharged') {
        stats.arrived += parseInt(row.count);
      } else if (row.status === 'delivered') {
        stats.delivered += parseInt(row.count);
      }
      stats.total_shipments += parseInt(row.count);
    });

    stats.pending_invoices = parseFloat(invoiceStats.rows[0].pending_amount || 0);
    stats.overdue_invoices = parseFloat(invoiceStats.rows[0].overdue_amount || 0);

    res.json({
      success: true,
      data: {
        stats,
        recent_shipments: recentShipments.rows,
        upcoming_arrivals: upcomingArrivals.rows
      }
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message: 'Failed to fetch dashboard' } });
  }
});

module.exports = router;