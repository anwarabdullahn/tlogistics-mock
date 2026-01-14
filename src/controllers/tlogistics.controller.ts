import { Controller, Post, Body, Logger, BadRequestException } from '@nestjs/common';
import { InventoryService } from '../services/inventory.service';
import { OrderService } from '../services/order.service';
import { ShipmentService } from '../services/shipment.service';
import {
  TLogisticsMockInventoryRequest,
  TLogisticsMockOrderRequest,
  TLogisticsMockShippingRequest,
  TLogisticsMockInventoryResponse,
  TLogisticsMockOrderResponse,
  TLogisticsMockShippingResponse,
} from '../types/tlogistics-mock.types';

@Controller('api/tlogistics-mock')
export class TLogisticsController {
  private readonly logger = new Logger(TLogisticsController.name);

  constructor(
    private readonly inventoryService: InventoryService,
    private readonly orderService: OrderService,
    private readonly shipmentService: ShipmentService,
  ) {}

  /**
   * Extract Inventory Request
   * Mimics T-Logistics SOAP API: extractInventory
   */
  @Post('inventory')
  async getInventory(
    @Body() request: TLogisticsMockInventoryRequest,
  ): Promise<TLogisticsMockInventoryResponse> {
    try {
      this.logger.log(`Inventory request for client: ${request.client_id}`);

      if (!request.client_id) {
        throw new BadRequestException('client_id is required');
      }

      return await this.inventoryService.getInventory(request.client_id);
    } catch (error) {
      this.logger.error(`Error in getInventory: ${error.message}`, error.stack);
      return {
        success: false,
        errorDescription: error.message,
      };
    }
  }

  /**
   * Create Order Request
   * Mimics T-Logistics SOAP API: mergeOrderHeaders
   */
  @Post('order')
  async createOrder(
    @Body() request: TLogisticsMockOrderRequest,
  ): Promise<TLogisticsMockOrderResponse> {
    try {
      this.logger.log(`Order creation request: ${request.orderId}`);

      if (!request.orderId || !request.receiver) {
        throw new BadRequestException('orderId and receiver details are required');
      }

      // Extract client_id from request headers or use a default
      // In real scenario, this would be extracted from authentication
      const clientId = this.extractClientId(request);

      return await this.orderService.createOrder(clientId, request);
    } catch (error) {
      this.logger.error(`Error in createOrder: ${error.message}`, error.stack);
      return {
        success: false,
        errorDescription: error.message,
      };
    }
  }

  /**
   * Shipping Manifest Request
   * Mimics T-Logistics SOAP API: extractShippingManifest
   */
  @Post('shipping')
  async getShippingManifest(
    @Body() request: TLogisticsMockShippingRequest,
  ): Promise<TLogisticsMockShippingResponse> {
    try {
      this.logger.log(`Shipping manifest request for order: ${request.order_id}`);

      if (!request.order_id || !request.client_id) {
        throw new BadRequestException('order_id and client_id are required');
      }

      return await this.shipmentService.getShippingManifest(
        request.order_id,
        request.client_id,
      );
    } catch (error) {
      this.logger.error(`Error in getShippingManifest: ${error.message}`, error.stack);
      return {
        success: false,
        errorDescription: error.message,
      };
    }
  }

  /**
   * Health check endpoint
   */
  @Post('health')
  async healthCheck(): Promise<{ status: string; timestamp: string }> {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
    };
  }

  private extractClientId(request: TLogisticsMockOrderRequest): string {
    // In a real scenario, this would be extracted from authentication headers
    // For now, use a hash of the receiver details to simulate client identification
    return `client_${request.receiver.countryCode}`.toLowerCase();
  }
}
