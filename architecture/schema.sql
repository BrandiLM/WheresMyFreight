-- ============================================================
-- WHERE'S MY FREIGHT? — Database Schema DDL
-- PostgreSQL 15+ with Row-Level Security
-- Generated: May 2026
-- ============================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM ('customer', 'vendor_user', 'vendor_admin', 'super_admin');
CREATE TYPE shipment_type AS ENUM ('lcl_cfs', 'fcl');
CREATE TYPE lcl_status AS ENUM ('pending', 'booked', 'received_at_cfs', 'in_transit', 'arrived_at_cfs', 'stuffed', 'stripped', 'delivered', 'cancelled');
CREATE TYPE fcl_status AS ENUM ('pending', 'booked', 'discharged', 'gated_in', 'gated_out', 'delivered', 'empty_returned', 'cancelled');
CREATE TYPE invoice_status AS ENUM ('draft', 'sent', 'paid', 'overdue', 'cancelled');
CREATE TYPE document_type AS ENUM ('bol', 'pod', 'invoice', 'customs', 'other');

-- ============================================================
-- TENANTS (CFS Warehouses / Vendors)
-- ============================================================

CREATE TABLE tenants (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name              VARCHAR(255) NOT NULL,
    subdomain         VARCHAR(100) UNIQUE NOT NULL,       -- e.g., easley.portal.com
    tenant_type       VARCHAR(20) DEFAULT 'cfs'            -- 'cfs' (CFS warehouse), 'drayage' (FCL carrier), 'both'
                        CHECK (tenant_type IN ('cfs', 'drayage', 'both')),
    logo_url          TEXT,
    website_url       TEXT,                                -- their existing website for embed/link mode
    portal_mode       VARCHAR(20) DEFAULT 'standalone'     -- 'standalone' (full site), 'link_only' (embed from their site)
                        CHECK (portal_mode IN ('standalone', 'link_only')),
    contact_email     VARCHAR(255),
    contact_phone     VARCHAR(50),
    address           TEXT,
    settings          JSONB DEFAULT '{}',
    is_active         BOOLEAN DEFAULT true,
    created_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at        TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_tenants_subdomain ON tenants(subdomain);
CREATE INDEX idx_tenants_is_active ON tenants(is_active);
CREATE INDEX idx_tenants_type ON tenants(tenant_type);

-- ============================================================
-- USERS
-- ============================================================

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID REFERENCES tenants(id) ON DELETE SET NULL,
    email           VARCHAR(255) UNIQUE NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    role            user_role NOT NULL DEFAULT 'customer',
    first_name      VARCHAR(100) NOT NULL,
    last_name       VARCHAR(100) NOT NULL,
    company_name    VARCHAR(255),
    phone           VARCHAR(50),
    avatar_url      TEXT,
    is_active       BOOLEAN DEFAULT true,
    email_verified  BOOLEAN DEFAULT false,
    last_login_at   TIMESTAMP WITH TIME ZONE,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    CONSTRAINT valid_role CHECK (
        CASE
            WHEN role = 'customer' THEN tenant_id IS NOT NULL
            WHEN role IN ('vendor_user', 'vendor_admin') THEN tenant_id IS NOT NULL
            ELSE true
        END
    )
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_users_role ON users(role);

-- ============================================================
-- CUSTOMER-TENANT ASSOCIATIONS
-- (Customers can belong to multiple tenants)
-- ============================================================

CREATE TABLE customer_tenants (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE (customer_id, tenant_id)
);

CREATE INDEX idx_customer_tenants_customer ON customer_tenants(customer_id);
CREATE INDEX idx_customer_tenants_tenant ON customer_tenants(tenant_id);

-- ============================================================
-- SHIPMENTS (Supports both LCL/CFS and FCL full container)
-- ============================================================

CREATE TABLE shipments (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    customer_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shipment_type       shipment_type NOT NULL DEFAULT 'lcl_cfs',
    reference_number    VARCHAR(100) NOT NULL,
    container_number    VARCHAR(50),
    bill_of_lading      VARCHAR(100),

    -- Common fields
    origin              VARCHAR(255),
    destination         VARCHAR(255),
    description         TEXT,
    weight_kg           DECIMAL(10,2),
    volume_cbm          DECIMAL(10,2),
    pieces              INTEGER,
    notes               TEXT,

    -- FCL-specific fields
    vessel_name         VARCHAR(255),
    voyage_number       VARCHAR(50),
    port_of_loading     VARCHAR(255),
    port_of_discharge   VARCHAR(255),
    container_size      VARCHAR(20),      -- '20', '40', '40HC', etc.
    seal_number         VARCHAR(50),
    chassis_number      VARCHAR(50),
    consignee_name      VARCHAR(255),
    notify_party        VARCHAR(255),
    pod_cutoff          DATE,              -- Port of discharge cutoff
    cy_cutoff           DATE,              -- Container yard cutoff

    -- CFS-specific fields
    warehouse_location  VARCHAR(255),
    stuff_date          DATE,
    stripping_date      DATE,

    -- Dates / Status
    arrival_date        DATE,
    arrival_time        TIME,
    delivery_date       DATE,
    lcl_status          lcl_status,
    fcl_status          fcl_status,
    created_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE (tenant_id, reference_number),

    CONSTRAINT check_shipment_type_status CHECK (
        (shipment_type = 'lcl_cfs' AND lcl_status IS NOT NULL AND fcl_status IS NULL) OR
        (shipment_type = 'fcl' AND fcl_status IS NOT NULL AND lcl_status IS NULL)
    )
);

CREATE INDEX idx_shipments_tenant ON shipments(tenant_id);
CREATE INDEX idx_shipments_customer ON shipments(customer_id);
CREATE INDEX idx_shipments_type ON shipments(shipment_type);
CREATE INDEX idx_shipments_lcl_status ON shipments(lcl_status);
CREATE INDEX idx_shipments_fcl_status ON shipments(fcl_status);
CREATE INDEX idx_shipments_arrival_date ON shipments(arrival_date);
CREATE INDEX idx_shipments_reference ON shipments(reference_number);
CREATE INDEX idx_shipments_container ON shipments(container_number);
CREATE INDEX idx_shipments_vessel ON shipments(vessel_name);

-- ============================================================
-- TRACKING EVENTS (Shipment History Timeline)
-- ============================================================

CREATE TABLE tracking_events (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    shipment_id     UUID NOT NULL REFERENCES shipments(id) ON DELETE CASCADE,
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    status          VARCHAR(50) NOT NULL,
    location        VARCHAR(255),
    event_timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    notes           TEXT,
    created_by      UUID REFERENCES users(id),
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_tracking_shipment ON tracking_events(shipment_id);
CREATE INDEX idx_tracking_tenant ON tracking_events(tenant_id);
CREATE INDEX idx_tracking_timestamp ON tracking_events(event_timestamp);

-- ============================================================
-- TRACKING MILESTONE DEFINITIONS
-- Configures which milestones are relevant per shipment type
-- ============================================================

CREATE TABLE tracking_milestone_definitions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    shipment_type   shipment_type NOT NULL,
    milestone_key   VARCHAR(50) NOT NULL,
    display_name    VARCHAR(100) NOT NULL,
    display_order   INTEGER NOT NULL,
    is_terminal     BOOLEAN DEFAULT false,   -- final milestone (delivered, empty_returned)
    icon            VARCHAR(50),             -- icon identifier for UI
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE (shipment_type, milestone_key)
);

-- Seed LCL/CFS milestones
INSERT INTO tracking_milestone_definitions (shipment_type, milestone_key, display_name, display_order, is_terminal, icon) VALUES
    ('lcl_cfs', 'booked',             'Booked',              1, false, 'calendar'),
    ('lcl_cfs', 'received_at_cfs',    'Received at CFS',     2, false, 'warehouse'),
    ('lcl_cfs', 'stuffed',            'Stuffed in Container', 3, false, 'package'),
    ('lcl_cfs', 'in_transit',         'In Transit',          4, false, 'truck'),
    ('lcl_cfs', 'arrived_at_cfs',     'Arrived at CFS',      5, false, 'warehouse'),
    ('lcl_cfs', 'stripped',           'Stripped from Container', 6, false, 'unpack'),
    ('lcl_cfs', 'customs_clearance',  'Customs Clearance',   7, false, 'clipboard'),
    ('lcl_cfs', 'delivered',          'Delivered',           8, true,  'check-circle');

-- Seed FCL milestones
INSERT INTO tracking_milestone_definitions (shipment_type, milestone_key, display_name, display_order, is_terminal, icon) VALUES
    ('fcl', 'booked',                 'Booked',              1, false, 'calendar'),
    ('fcl', 'empty_picked_up',        'Empty Picked Up',      2, false, 'box'),
    ('fcl', 'loaded_at_origin',       'Loaded at Origin',    3, false, 'package'),
    ('fcl', 'gated_in',               'Gated In (Port)',      4, false, 'gate-in'),
    ('fcl', 'vessel_departed',        'Vessel Departed',     5, false, 'ship'),
    ('fcl', 'vessel_arrived',         'Vessel Arrived',      6, false, 'ship'),
    ('fcl', 'discharged',             'Discharged',          7, false, 'anchor'),
    ('fcl', 'gated_out',              'Gated Out (Port)',     8, false, 'gate-out'),
    ('fcl', 'in_transit',             'In Transit to Destination', 9, false, 'truck'),
    ('fcl', 'delivered',              'Delivered',           10, true, 'check-circle'),
    ('fcl', 'empty_returned',         'Empty Returned',      11, true, 'rotate-ccw');

-- ============================================================
-- INVOICES
-- ============================================================

CREATE TABLE invoices (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    customer_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shipment_id     UUID REFERENCES shipments(id) ON DELETE SET NULL,
    invoice_number  VARCHAR(50) NOT NULL,
    amount          DECIMAL(12,2) NOT NULL DEFAULT 0,
    tax_amount      DECIMAL(12,2) DEFAULT 0,
    total_amount    DECIMAL(12,2) NOT NULL,
    currency        VARCHAR(3) DEFAULT 'USD',
    due_date        DATE,
    paid_date       DATE,
    status          invoice_status NOT NULL DEFAULT 'draft',
    line_items      JSONB DEFAULT '[]',
    notes           TEXT,
    pdf_url         TEXT,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE (tenant_id, invoice_number)
);

CREATE INDEX idx_invoices_tenant ON invoices(tenant_id);
CREATE INDEX idx_invoices_customer ON invoices(customer_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_due_date ON invoices(due_date);
CREATE INDEX idx_invoices_shipment ON invoices(shipment_id);

-- ============================================================
-- DOCUMENTS (BOL, POD, Customs, etc.)
-- ============================================================

CREATE TABLE documents (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    shipment_id     UUID REFERENCES shipments(id) ON DELETE CASCADE,
    invoice_id     UUID REFERENCES invoices(id) ON DELETE SET NULL,
    doc_type        document_type NOT NULL,
    file_name       VARCHAR(255) NOT NULL,
    file_url        TEXT NOT NULL,
    file_size       INTEGER,
    mime_type       VARCHAR(100),
    uploaded_by     UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_documents_tenant ON documents(tenant_id);
CREATE INDEX idx_documents_shipment ON documents(shipment_id);
CREATE INDEX idx_documents_type ON documents(doc_type);

-- ============================================================
-- REFRESH TOKENS (for JWT auth)
-- ============================================================

CREATE TABLE refresh_tokens (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash      VARCHAR(255) NOT NULL,
    expires_at      TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    revoked_at      TIMESTAMP WITH TIME ZONE,
    user_agent      TEXT,
    ip_address      INET
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_hash ON refresh_tokens(token_hash);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens(expires_at);

-- ============================================================
-- AUDIT LOG
-- ============================================================

CREATE TABLE audit_log (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id       UUID REFERENCES tenants(id) ON DELETE SET NULL,
    user_id         UUID REFERENCES users(id) ON DELETE SET NULL,
    action          VARCHAR(100) NOT NULL,
    entity_type     VARCHAR(50),
    entity_id       UUID,
    details         JSONB,
    ip_address      INET,
    user_agent      TEXT,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_audit_tenant ON audit_log(tenant_id);
CREATE INDEX idx_audit_user ON audit_log(user_id);
CREATE INDEX idx_audit_entity ON audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_created ON audit_log(created_at);

-- ============================================================
-- PASSWORD RESET TOKENS
-- ============================================================

CREATE TABLE password_reset_tokens (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash      VARCHAR(255) NOT NULL,
    expires_at      TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at         TIMESTAMP WITH TIME ZONE,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_password_reset_user ON password_reset_tokens(user_id);
CREATE INDEX idx_password_reset_hash ON password_reset_tokens(token_hash);

-- ============================================================
-- EMAIL VERIFICATION TOKENS
-- ============================================================

CREATE TABLE email_verification_tokens (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash      VARCHAR(255) NOT NULL,
    expires_at      TIMESTAMP WITH TIME ZONE NOT NULL,
    verified_at     TIMESTAMP WITH TIME ZONE,
    created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_email_verify_user ON email_verification_tokens(user_id);
CREATE INDEX idx_email_verify_hash ON email_verification_tokens(token_hash);

-- ============================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================

-- Enable RLS on tenant-scoped tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracking_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- Tenants can only see their own data
CREATE POLICY tenant_isolation_users ON users
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY tenant_isolation_shipments ON shipments
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY tenant_isolation_tracking ON tracking_events
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY tenant_isolation_invoices ON invoices
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY tenant_isolation_documents ON documents
    USING (tenant_id = current_setting('app.tenant_id', true)::uuid);

-- Customer isolation policy for shipments (both LCL and FCL)
CREATE POLICY customer_isolation_shipments ON shipments
    FOR SELECT USING (customer_id = current_setting('app.user_id', true)::uuid);

CREATE POLICY customer_isolation_invoices ON invoices
    FOR SELECT USING (customer_id = current_setting('app.user_id', true)::uuid);

-- ============================================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_tenants_updated_at
    BEFORE UPDATE ON tenants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_shipments_updated_at
    BEFORE UPDATE ON shipments
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- SEED DATA: Platform Admin (run once)
-- ============================================================

-- Password: PlatformAdmin123! (bcrypt hash)
INSERT INTO users (id, email, password_hash, role, first_name, last_name, is_active, email_verified)
VALUES (
    uuid_generate_v4(),
    'admin@whereismyfreight.com',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewKyNiNU1L/1w6Wq',
    'super_admin',
    'System',
    'Administrator',
    true,
    true
) ON CONFLICT (email) DO NOTHING;