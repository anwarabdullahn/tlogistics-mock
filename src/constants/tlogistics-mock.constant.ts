/**
 * T-Logistics Mock Service Constants
 */

// Supported carriers
export const SUPPORTED_CARRIERS = [
  { name: 'UPS', code: 'UPS' },
  { name: 'DHL', code: 'DHL' },
  { name: 'DHL Parcel', code: 'DHP' },
  { name: 'Maersk', code: 'MAERSK' },
  { name: 'FedEx', code: 'FEDEX' },
];

// Order statuses
export type OrderStatusType = 'created' | 'allocated' | 'picked' | 'packed' | 'shipped' | 'cancelled';
export const ORDER_STATUSES: OrderStatusType[] = ['created', 'allocated', 'picked', 'packed', 'shipped', 'cancelled'];

// Shipment statuses
export type ShipmentStatusType = 'awaiting_pickup' | 'in_transit' | 'delivered' | 'failed';
export const SHIPMENT_STATUSES: ShipmentStatusType[] = ['awaiting_pickup', 'in_transit', 'delivered', 'failed'];

// Cron schedules
export const CRON_EVERY_30_SECONDS = '*/30 * * * * *';
export const CRON_EVERY_MINUTE = '* * * * *';

// Mock service configuration
export const DEFAULT_INVENTORY_VARIANCE = 0.1; // 10% variance
export const DEFAULT_PROCESSING_TIME_MINUTES = 2; // Minutes to transition orders through statuses
