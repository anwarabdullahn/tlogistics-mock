# T-Logistics Mock Service - Quick Start

**⚡ Get running in 5 minutes**

## Prerequisites
- Docker & Docker Compose
- (Optional) Node.js 20+ if running without Docker

## Option 1: Docker Compose (Recommended)

```bash
cd tlogistics-mock
docker-compose up
```

Wait for output:
```
tlogistics-mock-app | T-Logistics Mock Service running on port 3010
```

✅ Service ready at: `http://localhost:3010`
📖 API Docs: `http://localhost:3010/docs`

## Option 2: Local Installation

```bash
cd tlogistics-mock
npm install
cp .env.example .env
npm run start:dev
```

## Verify It Works

### Test Health Check
```bash
curl -X POST http://localhost:3010/api/tlogistics-mock/health
```

Expected response:
```json
{"status":"healthy","timestamp":"2025-01-14T..."}
```

## Your First Order

### Step 1: Create Order
```bash
curl -X POST http://localhost:3010/api/tlogistics-mock/order \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": "TEST-001",
    "customerOrderNumber": "CUST-001",
    "invoiceTotal": 100,
    "currency": "EUR",
    "orderDate": "20250114",
    "incoterms": "DDP",
    "shippingPreference": "standard",
    "receiver": {
      "name": "Test User",
      "email": "test@example.com",
      "phone": "+49123456789",
      "address1": "123 Main St",
      "address2": "",
      "postalCode": "10115",
      "city": "Berlin",
      "province": "Berlin",
      "countryCode": "DE"
    },
    "items": [{
      "skuId": "SKU-001",
      "productDescription": "Test Item",
      "customerSkuId": "PROD-001",
      "qtyOrdered": 1,
      "productPrice": 100
    }]
  }'
```

Expected response:
```json
{
  "success": true,
  "orderId": "TEST-001",
  "warehouseOrderId": "550e8400-e29b-41d4-a716-446655440001"
}
```

### Step 2: Wait & Check Status

The cron job automatically progresses the order every 30 seconds:
- 0s: created ✓
- 30s: allocated 
- 2m: picked
- 4m: packed
- 6m: shipped ← Tracking generated here!

### Step 3: Get Shipping Info (After ~2-3 minutes)

```bash
curl -X POST http://localhost:3010/api/tlogistics-mock/shipping \
  -H "Content-Type: application/json" \
  -d '{
    "order_id": "TEST-001",
    "client_id": "client_de"
  }'
```

Expected response (when shipped):
```json
{
  "success": true,
  "shipments": [{
    "orderId": "TEST-001",
    "trackingNumber": "TL17052334...",
    "carrier": "DHL",
    "weight": 0,
    "shippedDate": "2025-01-14T..."
  }]
}
```

## Integrate with Main Service

Update your main service's `.env`:

```env
TLOGISTICS_API_BASE_URL=http://localhost:3010/api/tlogistics-mock
```

Then test order sync through main service UI.

## Common Commands

```bash
# View logs
docker-compose logs -f app

# View database
docker-compose exec postgres psql -U postgres -d tlogistics_mock

# Restart
docker-compose restart

# Stop
docker-compose down

# Full reset
docker-compose down -v && docker-compose up
```

## Swagger UI

Open: http://localhost:3010/docs

- Try out all endpoints
- See request/response schemas
- Auto-generated documentation

## Database Queries

```bash
# Connect to database
docker-compose exec postgres psql -U postgres -d tlogistics_mock

# List tables
\dt

# Check orders
SELECT order_id, status, created_at FROM mock_orders;

# Check inventory
SELECT sku_id, qty_on_hand, qty_allocated FROM mock_inventory;

# Check audit logs
SELECT action, description, created_at FROM mock_audit_logs ORDER BY created_at DESC LIMIT 10;
```

## Troubleshooting

### Port 3010 already in use
Edit `docker-compose.yml`:
```yaml
ports:
  - "3011:3010"  # Changed from 3010
```

### Database connection refused
```bash
# Check if postgres is running
docker ps | grep postgres

# Restart
docker-compose restart postgres
```

### Service won't start
```bash
# View logs
docker-compose logs app

# Rebuild
docker-compose down -v
docker-compose build --no-cache
docker-compose up
```

## What Happens Automatically

Every 30 seconds:
1. Orders progress through states
2. Shipments progress through states  
3. Inventory fluctuates randomly (±10%)
4. All changes logged to audit table

## Next Steps

1. ✅ Service running?
2. ✅ Health check passes?
3. Create a few test orders
4. Monitor their progression
5. Check shipping info
6. Integrate main service
7. Run full e2e test flow

## Documentation Files

- **README.md** - Full documentation
- **SETUP.md** - Detailed setup guide
- **API_REFERENCE.md** - All API endpoints
- **PROJECT_STRUCTURE.md** - Code organization
- **QUICKSTART.md** - This file

## API Endpoints Summary

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | /api/tlogistics-mock/health | Health check |
| POST | /api/tlogistics-mock/inventory | Get inventory |
| POST | /api/tlogistics-mock/order | Create order |
| POST | /api/tlogistics-mock/shipping | Get shipping info |

## Need Help?

1. Check logs: `docker-compose logs -f`
2. Read API_REFERENCE.md
3. Visit Swagger UI: http://localhost:3010/docs
4. Query database directly

## Pro Tips

- Seed data: `npm run seed`
- Format code: `npm run format`
- Lint: `npm run lint`
- Test: `npm run test`

---

🎉 **You're all set!** Happy testing!
