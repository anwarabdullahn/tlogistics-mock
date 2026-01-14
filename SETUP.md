# T-Logistics Mock Service - Setup Guide

## Quick Start

### Option 1: Using Docker Compose (Recommended)

```bash
cd tlogistics-mock
docker-compose up -d
```

This will:
1. Start PostgreSQL container
2. Install dependencies
3. Run the app in development mode
4. Apply schema migrations automatically

Access the service at: `http://localhost:3010`
API Documentation: `http://localhost:3010/docs`

### Option 2: Manual Setup

#### 1. Install Dependencies

```bash
cd tlogistics-mock
npm install
```

#### 2. Setup PostgreSQL

```bash
# Create database
createdb tlogistics_mock

# Or via psql
psql -U postgres
CREATE DATABASE tlogistics_mock;
```

#### 3. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your database credentials:
```env
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=tlogistics_mock
```

#### 4. Run the Service

```bash
npm run start:dev
```

#### 5. Seed Initial Data (Optional)

```bash
npm run seed
```

## Available Commands

```bash
# Development
npm run start:dev          # Run with hot reload

# Production
npm run build              # Build for production
npm start                  # Run production build

# Database
npm run seed               # Seed sample data

# Code Quality
npm run lint               # Run ESLint
npm run format             # Format with Prettier

# Testing
npm run test               # Run tests
npm run test:cov           # Test with coverage
```

## Verify Installation

1. **Health Check**
   ```bash
   curl -X POST http://localhost:3010/api/tlogistics-mock/health
   ```

   Expected response:
   ```json
   {
     "status": "healthy",
     "timestamp": "2025-01-14T10:30:24Z"
   }
   ```

2. **Swagger Documentation**
   Open browser: `http://localhost:3010/docs`

3. **Database Connection**
   ```bash
   psql -h localhost -U postgres -d tlogistics_mock
   ```

## Integration with Main Bundle Service

### Update Main Service Environment

In your main service's `.env`:

```env
# Replace the real T-Logistics URL with mock service
TLOGISTICS_API_BASE_URL=http://localhost:3010/api/tlogistics-mock
TLOGISTICS_API_USERNAME=any-user
TLOGISTICS_API_PASSWORD=any-password
```

### Configure Test Client

Add test data for your client:

```bash
# Connect to tlogistics_mock database
psql -h localhost -U postgres -d tlogistics_mock

# Insert test inventory
INSERT INTO mock_inventory (uuid, client_id, sku_id, description, qty_on_hand, qty_allocated, pallet_weight, pallet_height, pallet_width, pallet_depth, created_at, updated_at)
VALUES 
  ('550e8400-e29b-41d4-a716-446655440001', 'client_de', 'TEST-SKU-001', 'Test Product', 100, 20, 1.5, 10, 10, 10, NOW(), NOW()),
  ('550e8400-e29b-41d4-a716-446655440002', 'client_de', 'TEST-SKU-002', 'Another Product', 250, 50, 2.0, 15, 12, 12, NOW(), NOW());
```

## How It Works

### Order Lifecycle

1. **Created** (POST /order)
   - Order is saved in `mock_orders` table
   - Status: `created`

2. **Allocated** (via cron every 30s, ~2 minutes after creation)
   - Status changes to `allocated`

3. **Picked** (via cron)
   - Status changes to `picked`

4. **Packed** (via cron)
   - Status changes to `packed`

5. **Shipped** (via cron)
   - Status changes to `shipped`
   - Tracking number generated
   - Random carrier assigned
   - Shipment record created

### Shipment Lifecycle

1. **Awaiting Pickup** (automatic after order ships)
   - Shipment created with status `awaiting_pickup`
   - Tracking URL generated

2. **In Transit** (via cron, 30-120s after creation)
   - Status changes to `in_transit`
   - `pickup_at` timestamp recorded

3. **Delivered** (via cron, 30-120s after in_transit)
   - Status changes to `delivered`
   - `delivered_at` timestamp recorded

### Inventory Simulation

Every 30 seconds, cron job:
- Randomly adjusts inventory ±10%
- Ensures allocated qty ≤ on_hand qty
- Logs changes to audit_logs table

## Test Flow

1. **Create Inventory**
   ```bash
   # Via database seed or API (if exposed)
   ```

2. **Create Order**
   ```bash
   curl -X POST http://localhost:3010/api/tlogistics-mock/order \
     -H "Content-Type: application/json" \
     -d '{...order data...}'
   ```

3. **Monitor Status** (every 30 seconds)
   ```bash
   # Check main service's order status
   # It will show progression through statuses
   ```

4. **Check Shipping** (when shipped)
   ```bash
   curl -X POST http://localhost:3010/api/tlogistics-mock/shipping \
     -H "Content-Type: application/json" \
     -d '{"order_id": "ORD-123", "client_id": "client_de"}'
   ```

## Troubleshooting

### Container Issues

```bash
# View logs
docker-compose logs -f app

# Restart containers
docker-compose restart

# Complete reset
docker-compose down -v
docker-compose up -d
```

### Database Issues

```bash
# Check PostgreSQL is running
docker ps | grep postgres

# Access database directly
docker-compose exec postgres psql -U postgres -d tlogistics_mock

# Reset database
docker-compose exec postgres dropdb -U postgres tlogistics_mock
docker-compose exec postgres createdb -U postgres tlogistics_mock
```

### Port Already in Use

Change ports in `docker-compose.yml`:
```yaml
ports:
  - "5433:5432"  # PostgreSQL
  - "3011:3010"  # App
```

Then update `.env`:
```env
DB_PORT=5433
PORT=3011
```

## Performance Notes

- Cron jobs run every 30 seconds
- Order progression: ~2 minutes total
- Shipment progression: ~1-4 minutes total
- Database: Automatically creates schema on start
- Indexes on: client_id, sku_id, order_id, status, tracking_number

## Logs

Development logs show:
- Cron job execution
- API request/response
- Database operations
- Error details

Monitor with:
```bash
docker-compose logs -f app | grep "CronService"
```

## Clean Up

```bash
# Stop services
docker-compose down

# Remove volumes
docker-compose down -v

# Remove containers
docker rm tlogistics-mock-app tlogistics-mock-postgres
```

## Next Steps

1. Start the service
2. Verify health check passes
3. Create test orders via API
4. Monitor cron job progression
5. Integrate with main service
6. Test order sync in main service
