const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

async function seedDatabase() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    console.log('🌱 Seeding database...');

    // Check if admin already exists
    const existing = await pool.query(
      `SELECT id FROM users WHERE email = 'admin@whereismyfreight.com'`
    );

    if (existing.rows.length > 0) {
      console.log('✅ Database already seeded, skipping');
      return;
    }

    // Create admin user
    const adminId = uuidv4();
    const adminHash = await bcrypt.hash('PlatformAdmin123!', 12);

    await pool.query(
      `INSERT INTO users (id, email, password_hash, role, first_name, last_name, is_active, email_verified)
       VALUES ($1, 'admin@whereismyfreight.com', $2, 'super_admin', 'System', 'Administrator', true, true)`,
      [adminId, adminHash]
    );

    // Create a demo tenant (WTCFS-style CFS)
    const tenantId = uuidv4();
    await pool.query(
      `INSERT INTO tenants (id, name, subdomain, tenant_type, portal_mode, contact_email)
       VALUES ($1, 'Demo CFS Warehouse', 'demo', 'both', 'standalone', 'demo@example.com')`,
      [tenantId]
    );

    // Create a demo vendor admin
    const vendorId = uuidv4();
    const vendorHash = await bcrypt.hash('Vendor123!', 12);
    await pool.query(
      `INSERT INTO users (id, tenant_id, email, password_hash, role, first_name, last_name, company_name, is_active, email_verified)
       VALUES ($1, $2, 'vendor@demo.com', $3, 'vendor_admin', 'Sarah', 'Johnson', 'Demo CFS Warehouse', true, true)`,
      [vendorId, tenantId, vendorHash]
    );

    // Create a demo customer
    const customerId = uuidv4();
    const customerHash = await bcrypt.hash('Customer123!', 12);
    await pool.query(
      `INSERT INTO users (id, tenant_id, email, password_hash, role, first_name, last_name, company_name, is_active, email_verified)
       VALUES ($1, $2, 'customer@demo.com', $3, 'customer', 'John', 'Smith', 'Acme Logistics', true, true)`,
      [customerId, tenantId, customerHash]
    );

    // Link customer to tenant
    await pool.query(
      `INSERT INTO customer_tenants (id, customer_id, tenant_id)
       VALUES ($1, $2, $3)`,
      [uuidv4(), customerId, tenantId]
    );

    // Create demo LCL shipment
    const lclShipmentId = uuidv4();
    await pool.query(
      `INSERT INTO shipments (id, tenant_id, customer_id, shipment_type, reference_number, container_number,
        origin, destination, lcl_status, arrival_date, weight_kg, volume_cbm, pieces, description, warehouse_location)
       VALUES ($1, $2, $3, 'lcl_cfs', 'WMF-2026-0001', 'MSCU4820347',
        'Shanghai, China', 'Los Angeles, USA', 'in_transit', '2026-05-25', 12450, 32, 24, 'Electronics - 24 pallets', 'Warehouse A3')`,
      [lclShipmentId, tenantId, customerId]
    );

    // Add tracking events for LCL shipment
    const events = [
      { status: 'booked', location: 'Shanghai, China', ts: '2026-05-08T09:30:00Z', notes: 'Shipment created' },
      { status: 'received_at_cfs', location: 'Shanghai CFS', ts: '2026-05-09T14:15:00Z', notes: 'Cargo received at consolidation warehouse' },
      { status: 'stuffed', location: 'Shanghai CFS', ts: '2026-05-10T08:00:00Z', notes: 'Container stuffed and sealed' },
      { status: 'in_transit', location: 'At Sea', ts: '2026-05-11T12:00:00Z', notes: 'Vessel departed - ETA May 25' },
    ];

    for (const event of events) {
      await pool.query(
        `INSERT INTO tracking_events (id, shipment_id, tenant_id, status, location, event_timestamp, notes, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [uuidv4(), lclShipmentId, tenantId, event.status, event.location, event.ts, event.notes, vendorId]
      );
    }

    // Create demo FCL shipment
    const fclShipmentId = uuidv4();
    await pool.query(
      `INSERT INTO shipments (id, tenant_id, customer_id, shipment_type, reference_number, container_number,
        origin, destination, fcl_status, vessel_name, voyage_number, port_of_loading, port_of_discharge, container_size, seal_number,
        arrival_date, weight_kg, consignee_name)
       VALUES ($1, $2, $3, 'fcl', 'WMF-2026-0002', 'MSKU9876543',
        'Ningbo, China', 'Chicago, USA', 'gated_in', 'Emma Maersk', 'V.246E', 'Ningbo', 'Long Beach', '40HC', 'ML987654',
        '2026-05-28', 28500, 'Acme Logistics Chicago')`,
      [fclShipmentId, tenantId, customerId]
    );

    // Add tracking events for FCL shipment
    const fclEvents = [
      { status: 'booked', location: 'Ningbo, China', ts: '2026-05-05T10:00:00Z', notes: 'Container booking confirmed' },
      { status: 'empty_picked_up', location: 'Ningbo Container Yard', ts: '2026-05-06T08:30:00Z', notes: 'Empty container picked up' },
      { status: 'loaded_at_origin', location: 'Ningbo, China', ts: '2026-05-07T16:00:00Z', notes: 'Container loaded at shipper facility' },
      { status: 'gated_in', location: 'Ningbo Port Terminal', ts: '2026-05-08T11:45:00Z', notes: 'Container gated in at terminal' },
    ];

    for (const event of fclEvents) {
      await pool.query(
        `INSERT INTO tracking_events (id, shipment_id, tenant_id, status, location, event_timestamp, notes, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [uuidv4(), fclShipmentId, tenantId, event.status, event.location, event.ts, event.notes, vendorId]
      );
    }

    // Create an invoice
    await pool.query(
      `INSERT INTO invoices (id, tenant_id, customer_id, shipment_id, invoice_number, amount, tax_amount, total_amount, status, due_date, line_items)
       VALUES ($1, $2, $3, $4, 'INV-2026-0001', 2450.00, 196.00, 2646.00, 'sent', '2026-06-15',
        '[{"description":"CFS Warehouse Handling - 24 pallets","quantity":24,"unit_price":75,"total":1800},{"description":"Documentation Fee","quantity":1,"unit_price":150,"total":150},{"description":"Container Stuffing","quantity":1,"unit_price":500,"total":500}]')`,
      [uuidv4(), tenantId, customerId, lclShipmentId]
    );

    console.log('✅ Database seeded successfully!');
    console.log('');
    console.log('   Demo Accounts:');
    console.log('   ─────────────');
    console.log('   Admin:   admin@whereismyfreight.com / PlatformAdmin123!');
    console.log('   Vendor:  vendor@demo.com / Vendor123!');
    console.log('   Customer: customer@demo.com / Customer123!');
    console.log('');
    console.log('   Demo data: 2 shipments (1 LCL, 1 FCL) + 1 invoice created');

  } catch (err) {
    console.error('❌ Seed failed:', err.message);
  } finally {
    await pool.end();
  }
}

seedDatabase();
