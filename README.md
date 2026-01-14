# T-Logistics Mock Service

A standalone NestJS-based mock service that simulates T-Logistics SOAP API for testing and integration purposes. The service runs with PostgreSQL and includes automatic cron jobs to simulate order and shipment processing every 30 seconds.

## Features

- **Mock T-Logistics API Endpoints**
  - Inventory extraction (extractInventory)
  - Order creation (mergeOrderHeaders)
  - Shipping manifest retrieval (extractShippingManifest)

- **Database Management**
  - PostgreSQL for persistent storage
  - TypeORM entities for inventory, orders, shipments, and audit logs
  - Automatic schema synchronization

- **Automated Simulations**
  - Order state progression (created → allocated → picked → packed → shipped)
  - Shipment state progression (awaiting_pickup → in_transit → delivered)
  - Inventory fluctuation simulation
  - Cron jobs running every 30 seconds

- **API Documentation**
  - Swagger/OpenAPI documentation at `/docs`
  - JSON request/response format

## Prerequisites

- Node.js 18+ or 20+
- PostgreSQL 12+
- npm or yarn

## Installation

```bash
cd tlogistics-mock
npm install
```

## Environment Setup

Create a `.env` file based on `.env.example`:

```bash
cp .env.example .env
```

Configure the following variables:

```env
NODE_ENV=development
PORT=3010
APP_NAME=tlogistics-mock

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=tlogistics_mock

# Mock service credentials
MOCK_AUTH_KEY=test-auth-key
MOCK_IDENTIFIER=test-identifier
MOCK_USER_ID=test-user
MOCK_SITE_ID=test-site
```

## Database Setup

Create PostgreSQL database:

```bash
createdb tlogistics_mock
```

Or using psql:

```sql
CREATE DATABASE tlogistics_mock;
```

## Running the Service

### Development Mode

```bash
npm run start:dev
```

### Production Mode

```bash
npm run build
npm start
```

### Seed Database (Optional)

```bash
npm run seed
```

This creates sample inventory data for testing.

## API Endpoints

### 1. Extract Inventory

```
POST /api/tlogistics-mock/inventory
```

Request:
```json
{
  "client_id": "client_de"
}
```

Response:
```json
{
  "success": true,
  "results": [
    {
      "skuId": "SKU-001",
      "description": "Test Product 1",
      "qtyOnHand": 100,
      "qtyAllocated": 20,
      "palletWeight": 1.5,
      "palletHeight": 10,
      "palletWidth": 10,
      "palletDepth": 10
    }
  ]
}
```

### 2. Create Order

```
POST /api/tlogistics-mock/order
```

Request:
```json
{
  "orderId": "ORD-123456",
  "customerOrderNumber": "CUST-789",
  "invoiceTotal": 100.00,
  "currency": "EUR",
  "orderDate": "20250114",
  "incoterms": "DDP",
  "shippingPreference": "standard",
  "receiver": {
    "name": "John Doe",
    "email": "john@example.com",
    "phone": "+49123456789",
    "address1": "123 Main Street",
    "address2": "Apt 4",
    "postalCode": "10001",
    "city": "Berlin",
    "province": "Berlin",
    "countryCode": "DE"
  },
  "items": [
    {
      "skuId": "SKU-001",
      "productDescription": "Product Name",
      "customerSkuId": "PROD-001",
      "qtyOrdered": 2,
      "productPrice": 50.00
    }
  ]
}
```

Response:
```json
{
  "success": true,
  "orderId": "ORD-123456",
  "warehouseOrderId": "uuid"
}
```

### 3. Get Shipping Manifest

```
POST /api/tlogistics-mock/shipping
```

Request:
```json
{
  "order_id": "ORD-123456",
  "client_id": "client_de"
}
```

Response:
```json
{
  "success": true,
  "shipments": [
    {
      "orderId": "ORD-123456",
      "trackingNumber": "TL1705233424123ABC",
      "carrier": "DHL",
      "weight": 2.5,
      "shippedDate": "2025-01-14T10:30:24Z"
    }
  ]
}
```

### 4. Health Check

```
POST /api/tlogistics-mock/health
```

Response:
```json
{
  "status": "healthy",
  "timestamp": "2025-01-14T10:30:24Z"
}
```

## Automatic Cron Jobs

The service automatically runs cron jobs every 30 seconds that:

1. **Process Order Progression**
   - Moves orders through states (created → allocated → picked → packed → shipped)
   - Takes ~2 minutes for full progression

2. **Process Shipment Progression**
   - Moves shipments through states (awaiting_pickup → in_transit → delivered)
   - Randomized delays between 30-120 seconds per state

3. **Simulate Inventory Fluctuation**
   - Randomly adjusts inventory quantities (±10%)
   - Keeps allocated quantities within available stock

## Database Schema

### mock_inventory
- `uuid` (PK)
- `client_id` (indexed)
- `sku_id` (indexed)
- `description`
- `qty_on_hand`
- `qty_allocated`
- `pallet_weight`, `pallet_height`, `pallet_width`, `pallet_depth`
- `created_at`, `updated_at`

### mock_orders
- `uuid` (PK)
- `client_id` (indexed)
- `order_id` (indexed)
- `customer_order_number`
- `status` (indexed): created|allocated|picked|packed|shipped|cancelled
- `receiver_details` (JSONB)
- `items` (JSONB)
- `invoice_total`, `currency`, `shipping_preference`
- `tracking_number`, `carrier`, `shipped_at`
- `created_at`, `updated_at`

### mock_shipments
- `uuid` (PK)
- `client_id` (indexed)
- `order_id` (indexed)
- `tracking_number` (indexed)
- `carrier`
- `status` (indexed): awaiting_pickup|in_transit|delivered|failed
- `tracking_url`
- `weight`, `dimensions`
- `pickup_at`, `delivered_at`
- `created_at`, `updated_at`

### mock_audit_logs
- `uuid` (PK)
- `client_id` (indexed)
- `action` (indexed)
- `entity_id`, `entity_type`
- `changes` (JSONB)
- `description`
- `created_at` (indexed)

## Integration with Main Service

To integrate this mock service with your main T-Logistics integration:

1. Update the `TLOGISTICS_API_BASE_URL` in your main service to point to this mock service:
   ```env
   TLOGISTICS_API_BASE_URL=http://localhost:3010/api/tlogistics-mock
   ```

2. The mock service will respond to the same API calls as the real T-Logistics service

3. All order and shipment state changes are automatically simulated via cron jobs

## Troubleshooting

### Database Connection Issues

```bash
# Check PostgreSQL connection
psql -h localhost -U postgres -d tlogistics_mock

# Verify connection string in .env
```

### Cron Jobs Not Running

- Check logs for errors in `CronService`
- Ensure database has orders before cron jobs execute
- Verify `@nestjs/schedule` is imported in `AppModule`

### API Returning Errors

- Check swagger documentation at `/docs`
- Verify client_id exists in database
- Review logs for detailed error messages

## Development

### Code Style

Uses ESLint and Prettier:

```bash
npm run lint
npm run format
```

### Testing

```bash
npm run test
npm run test:cov
```

## Production Deployment

1. Build the application:
   ```bash
   npm run build
   ```

2. Run with Node:
   ```bash
   NODE_ENV=production npm start
   ```

3. Use process manager (PM2):
   ```bash
   pm2 start dist/main.js --name tlogistics-mock
   ```

## License

UNLICENSED - Wayfindr Internal Use Only

## Support

For issues or questions, contact the development team.
