# Where's My Freight? - Logistics Portal

A multi-tenant SaaS logistics portal for tracking LCL/CFS and FCL shipments, managing invoices, and providing customer visibility into freight movement.

## Features

- **Multi-tenant Architecture** - Subdomain-based routing for white-label portals (track.tenantcompany.com)
- **Customer Portal** - Track shipments, view invoices, access documents
- **Vendor Portal** - Manage shipments, add tracking events, create invoices
- **Admin Portal** - Platform analytics, tenant management, user management
- **Public Tracking** - No-auth tracking page for embedding on partner websites

## Tech Stack

- **Frontend**: Next.js 14 (React, App Router)
- **Backend**: Express.js (Node.js)
- **Database**: PostgreSQL 15 with Row-Level Security
- **Authentication**: JWT with refresh tokens

## Getting Started

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- PostgreSQL (or use the Docker setup)

### Setup with Docker

```bash
# Navigate to project directory
cd whereismyfreight

# Start all services (API, Web, PostgreSQL)
docker-compose up -d

# Initialize database (first time only)
docker-compose exec api npm run migrate
docker-compose exec api npm run seed
```

The application will be available at:
- Frontend: http://localhost:3000
- API: http://localhost:3001/api/v1

### Local Development (without Docker)

**Backend:**
```bash
cd api
npm install
cp ../.env.example .env  # Edit with your settings
npm run dev
```

**Frontend:**
```bash
cd web
npm install
cp ../.env.example .env.local  # Edit with your settings
npm run dev
```

## Project Structure

```
whereismyfreight/
├── web/                    # Next.js frontend
│   ├── src/
│   │   ├── app/           # App Router pages
│   │   │   ├── customer/  # Customer dashboard pages
│   │   │   ├── vendor/    # Vendor portal pages
│   │   │   ├── admin/     # Admin portal pages
│   │   │   ├── login/
│   │   │   ├── register/
│   │   │   └── page.tsx   # Public tracking page
│   │   ├── components/    # Reusable UI components
│   │   ├── lib/          # API client, utilities
│   │   └── styles/       # Global styles
│   └── package.json
├── api/                    # Express backend
│   ├── src/
│   │   ├── routes/       # API route handlers
│   │   ├── middleware/   # Auth, validation
│   │   ├── utils/        # Database, helpers
│   │   └── index.js      # Entry point
│   └── package.json
├── architecture/
│   └── schema.sql        # PostgreSQL schema
├── docker-compose.yml
└── .env.example
```

## API Endpoints

### Authentication
- `POST /auth/register` - Register new user
- `POST /auth/login` - Login
- `POST /auth/refresh` - Refresh token
- `POST /auth/logout` - Logout
- `GET /auth/me` - Get current user

### Customer (requires auth)
- `GET /dashboard` - Dashboard stats
- `GET /shipments` - List shipments
- `GET /shipments/:id` - Shipment detail with tracking events
- `GET /invoices` - List invoices
- `GET /invoices/:id` - Invoice detail

### Vendor (requires vendor role)
- `GET /vendor/dashboard` - Vendor dashboard stats
- `GET /vendor/shipments` - List tenant shipments
- `POST /vendor/shipments` - Create shipment
- `PUT /vendor/shipments/:id` - Update shipment
- `POST /vendor/shipments/:id/events` - Add tracking event
- `POST /vendor/invoices` - Create invoice

### Admin (requires super_admin)
- `GET /admin/tenants` - List tenants
- `POST /admin/tenants` - Create tenant
- `GET /admin/users` - List users
- `PUT /admin/users/:id` - Update user
- `GET /admin/analytics` - Platform analytics

### Public
- `GET /track/public/:reference` - Public tracking (no auth)

## Shipment Types & Milestones

### LCL/CFS
Booked → Received at CFS → Stuffed → In Transit → Arrived at CFS → Stripped → Customs → Delivered

### FCL
Booked → Empty Picked Up → Loaded at Origin → Gated In → Vessel Departed → Vessel Arrived → Discharged → Gated Out → In Transit → Delivered → Empty Returned

## Default Login

After seeding:
- **Platform Admin**: admin@whereismyfreight.com / PlatformAdmin123!

## License

Proprietary - All rights reserved