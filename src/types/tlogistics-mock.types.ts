/**
 * T-Logistics Mock Service Types
 * Based on codebase: apps/warehouse/src/types/warehouse.types.ts
 */

export interface TLogisticsMockAuth {
  authkey: string;
  identifier: string;
  password: string;
  userId: string;
  siteId: string;
  clientId: string;
}

export interface TLogisticsMockInventoryRequest {
  client_id: string;
}

export interface TLogisticsMockInventoryItem {
  skuId: string;
  description: string;
  qtyOnHand: number;
  qtyAllocated: number;
  palletWeight: number;
  palletHeight: number;
  palletWidth: number;
  palletDepth: number;
}

export interface TLogisticsMockInventoryResponse {
  success: boolean;
  errorDescription?: string;
  results?: TLogisticsMockInventoryItem[];
}

export interface TLogisticsMockOrderReceiver {
  name: string;
  email: string;
  phone: string;
  address1: string;
  address2: string;
  postalCode: string;
  city: string;
  province: string;
  countryCode: string;
}

export interface TLogisticsMockOrderItem {
  skuId: string;
  productDescription: string;
  customerSkuId: string;
  qtyOrdered: number;
  productPrice: number;
  customsPrice?: number;
}

export interface TLogisticsMockOrderRequest {
  orderId: string;
  customerOrderNumber: string;
  invoiceTotal: number;
  currency: string;
  orderDate: string;
  incoterms: string;
  shippingPreference: string;
  receiver: TLogisticsMockOrderReceiver;
  items: TLogisticsMockOrderItem[];
  vatNumbers?: string;
}

export interface TLogisticsMockOrderResponse {
  success: boolean;
  errorDescription?: string;
  orderId?: string;
  warehouseOrderId?: string;
}

export interface TLogisticsMockShippingRequest {
  order_id: string;
  client_id: string;
}

export interface TLogisticsMockShippingManifestItem {
  orderId: string;
  trackingNumber: string;
  carrier: string;
  weight: number;
  shippedDate: string;
}

export interface TLogisticsMockShippingResponse {
  success: boolean;
  errorDescription?: string;
  shipments?: TLogisticsMockShippingManifestItem[];
}
