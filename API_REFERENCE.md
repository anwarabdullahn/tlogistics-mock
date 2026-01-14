# T-Logistics Mock Service - API Reference

## Base URL

```
http://localhost:3010/api/tlogistics-mock
```

## Authentication

Currently, the mock service does not enforce authentication. In production, add headers:

```
Authorization: Bearer <token>
```

## Endpoints

### 1. Extract Inventory

**Endpoint:** `POST /inventory`

**Description:** Retrieves all inventory for a specific client, simulating T-Logistics' `extractInventory` SOAP method.

**Request:**
```json
{
  "client_id": "client_de"
}
```

**Response (Success):**
```json
{
  "success": true,
  "results": [
    {
      "skuId": "SKU-001",
      "description": "Product Name",
      "qtyOnHand": 95,
      "qtyAllocated": 18,
      "palletWeight": 1.5,
      "palletHeight": 10,
      "palletWidth": 10,
      "palletDepth": 10
    }
  ]
}
```

**Response (Error):**
```json
{
  "success": false,
  "errorDescription": "client_id is required"
}
```

**Parameters:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| client_id | string | Yes | Unique client identifier |

---

### 2. Create Order

**Endpoint:** `POST /order`

**Description:** Creates a new order in the warehouse system, simulating T-Logistics' `mergeOrderHeaders` SOAP method.

**Request:**
```json
{
  "orderId": "ORD-2025-001234",
  "customerOrderNumber": "CUST-ORD-5678",
  "invoiceTotal": 299.99,
  "currency": "EUR",
  "orderDate": "20250114",
  "incoterms": "DDP",
  "shippingPreference": "express",
  "receiver": {
    "name": "Max Müller",
    "email": "max@example.com",
    "phone": "+49123456789",
    "address1": "Hauptstraße 123",
    "address2": "3. OG",
    "postalCode": "10115",
    "city": "Berlin",
    "province": "Berlin",
    "countryCode": "DE"
  },
  "items": [
    {
      "skuId": "SKU-001",
      "productDescription": "Wireless Headphones",
      "customerSkuId": "PROD-WH-001",
      "qtyOrdered": 2,
      "productPrice": 129.99,
      "customsPrice": 259.98
    },
    {
      "skuId": "SKU-002",
      "productDescription": "USB-C Cable",
      "customerSkuId": "PROD-CABLE-001",
      "qtyOrdered": 5,
      "productPrice": 9.99
    }
  ],
  "vatNumbers": "DE123456789"
}
```

**Response (Success):**
```json
{
  "success": true,
  "orderId": "ORD-2025-001234",
  "warehouseOrderId": "550e8400-e29b-41d4-a716-446655440001"
}
```

**Response (Error):**
```json
{
  "success": false,
  "errorDescription": "orderId and receiver details are required"
}
```

**Parameters:**

**Header Fields:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| orderId | string | Yes | Unique order identifier |
| customerOrderNumber | string | Yes | Customer's order reference |
| invoiceTotal | number | Yes | Total invoice amount |
| currency | string | Yes | Currency code (EUR, USD, etc.) |
| orderDate | string | Yes | Order date (yyyyMMdd format) |
| incoterms | string | Yes | Incoterms (DDP, DDU, etc.) |
| shippingPreference | string | Yes | Shipping method (standard, express, etc.) |
| vatNumbers | string | No | VAT/Tax identification |

**Receiver Fields:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| name | string | Yes | Recipient full name |
| email | string | Yes | Email address |
| phone | string | Yes | Phone number |
| address1 | string | Yes | Street address |
| address2 | string | No | Apartment/Suite number |
| postalCode | string | Yes | ZIP/Postal code |
| city | string | Yes | City |
| province | string | Yes | State/Province |
| countryCode | string | Yes | ISO 2-letter country code |

**Item Fields:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| skuId | string | Yes | Stock Keeping Unit |
| productDescription | string | Yes | Product name/description |
| customerSkuId | string | Yes | Customer's SKU reference |
| qtyOrdered | number | Yes | Quantity ordered |
| productPrice | number | Yes | Unit price |
| customsPrice | number | No | Customs declared value |

---

### 3. Get Shipping Manifest

**Endpoint:** `POST /shipping`

**Description:** Retrieves shipping information for a shipped order, simulating T-Logistics' `extractShippingManifest` SOAP method.

**Request:**
```json
{
  "order_id": "ORD-2025-001234",
  "client_id": "client_de"
}
```

**Response (Order Not Shipped):**
```json
{
  "success": true,
  "shipments": []
}
```

**Response (Order Shipped):**
```json
{
  "success": true,
  "shipments": [
    {
      "orderId": "ORD-2025-001234",
      "trackingNumber": "TL1705233424123ABC",
      "carrier": "DHL",
      "weight": 2.75,
      "shippedDate": "2025-01-14T10:30:24.000Z"
    }
  ]
}
```

**Response (Error):**
```json
{
  "success": false,
  "errorDescription": "Order not found: ORD-2025-001234"
}
```

**Parameters:**
| Field | Type | Required | Description |
|-------|------|----------|-------------|
| order_id | string | Yes | Order identifier |
| client_id | string | Yes | Client identifier |

---

### 4. Health Check

**Endpoint:** `POST /health`

**Description:** Service health check endpoint.

**Request:**
```json
{}
```

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2025-01-14T10:30:24.000Z"
}
```

---

## Order Status Flow

Orders progress through states automatically every 30 seconds:

```
created (0s) 
  ↓ (~2 min)
allocated 
  ↓ (~2 min)
picked 
  ↓ (~2 min)
packed 
  ↓ (~2 min)
shipped ← Shipment created here
  ↓ (final state)
```

## Shipment Status Flow

Shipments progress automatically after order is shipped:

```
awaiting_pickup (30-120s random)
  ↓
in_transit (30-120s random)
  ↓
delivered (final state)
```

## Example Integration Flow

### Step 1: Create Initial Inventory

```bash
# This is typically done via database or API seeding
# Database: INSERT INTO mock_inventory ...
```

### Step 2: Check Available Inventory

```bash
curl -X POST http://localhost:3010/api/tlogistics-mock/inventory \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "client_de"
  }'
```

### Step 3: Create Order

```bash
curl -X POST http://localhost:3010/api/tlogistics-mock/order \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": "ORD-2025-001234",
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
        "productDescription": "Test Product",
        "customerSkuId": "PROD-001",
        "qtyOrdered": 2,
        "productPrice": 50.00
      }
    ]
  }'
```

**Response:**
```json
{
  "success": true,
  "orderId": "ORD-2025-001234",
  "warehouseOrderId": "550e8400-e29b-41d4-a716-446655440001"
}
```

### Step 4: Poll Order Status (in main service)

Wait 2-3 minutes and check the order status in your main service. The mock service's cron job will automatically progress the order through states.

### Step 5: Check Shipping When Shipped

```bash
curl -X POST http://localhost:3010/api/tlogistics-mock/shipping \
  -H "Content-Type: application/json" \
  -d '{
    "order_id": "ORD-2025-001234",
    "client_id": "client_de"
  }'
```

## Error Handling

All endpoints return a success flag:

```json
{
  "success": false,
  "errorDescription": "Detailed error message"
}
```

**Common Errors:**
- Missing required fields
- Client/Order not found
- Database connection issues
- Invalid data format

## Rate Limiting

Currently not implemented. Can be added via `@nestjs/throttler`.

## Inventory Simulation Details

Every 30 seconds, inventory is adjusted:
- Random change: ±10% of current quantity
- Allocated never exceeds on_hand
- Changes logged to audit_logs table

Example: 
```
Initial: qty_on_hand=100, qty_allocated=20
After: qty_on_hand=92, qty_allocated=20 (8% decrease)
```

## Supported Carriers

- UPS
- DHL
- DHL Parcel (DHP)
- Maersk
- FedEx

Randomly assigned when order ships.

## Database Notes

All requests are persisted to PostgreSQL:
- Inventory changes audit trail
- Order history with full details
- Shipment tracking history
- Complete audit logs

Can be queried directly for testing/debugging.

## Webhook Support

Currently not implemented. Can be added to notify main service of state changes.

## Next Steps

1. Run `docker-compose up` to start the service
2. Access Swagger docs at `http://localhost:3010/docs`
3. Test endpoints using curl or Postman
4. Integrate with main service by updating `TLOGISTICS_API_BASE_URL`
