import { Controller, Post, Body, Logger, BadRequestException, RawBodyRequest, Req, Get } from '@nestjs/common';
import { Request } from 'express';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { XMLParser, XMLBuilder } from 'fast-xml-parser';
import { InventoryService } from '../services/inventory.service';
import { OrderService } from '../services/order.service';
import { ShipmentService } from '../services/shipment.service';
import { SeedService } from '../services/seed.service';
import {
  TLogisticsMockInventoryRequest,
  TLogisticsMockOrderRequest,
  TLogisticsMockShippingRequest,
  TLogisticsMockInventoryResponse,
  TLogisticsMockOrderResponse,
  TLogisticsMockShippingResponse,
} from '../types/tlogistics-mock.types';

@Controller('tlogistics-mock')
@ApiTags('T-Logistics SOAP API')
export class TLogisticsController {
  private readonly logger = new Logger(TLogisticsController.name);

  constructor(
    private readonly inventoryService: InventoryService,
    private readonly orderService: OrderService,
    private readonly shipmentService: ShipmentService,
    private readonly seedService: SeedService,
  ) {}

  /**
   * SOAP API Endpoint
   * Handles SOAP XML requests from the backend warehouse service
   */
  @Post()
  @ApiOperation({
    summary: 'SOAP API Endpoint',
    description: 'Handles SOAP XML requests for order management (mergeOrderHeaders, extractInventory, extractShippingManifest)',
  })
  @ApiBody({
    schema: {
      example: `<?xml version="1.0" encoding="UTF-8"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">
  <s:Body>
    <mergeOrderHeaders>
      <InterfaceSettings_1>
        <userId>API-CBIP</userId>
        <authenticationKey>secret</authenticationKey>
      </InterfaceSettings_1>
      <arrayOfMergeGeneratedOrderHeader_2>
        <value>
          <orderId>66063</orderId>
          <customerOrderNumber>66063</customerOrderNumber>
          <name>John Doe</name>
          <address1>123 Main Street</address1>
          <town>New York</town>
          <postcode>10001</postcode>
          <country>US</country>
        </value>
      </arrayOfMergeGeneratedOrderHeader_2>
    </mergeOrderHeaders>
  </s:Body>
</s:Envelope>`,
    },
  })
  @ApiResponse({
    status: 200,
    description: 'SOAP XML response',
    schema: {
      example: `<?xml version="1.0" encoding="UTF-8"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">
  <s:Body>
    <mergeOrderHeadersResponse xmlns="http://dcswebservice/wsdl">
      <result>
        <success>true</success>
        <errorDescription></errorDescription>
      </result>
    </mergeOrderHeadersResponse>
  </s:Body>
</s:Envelope>`,
    },
  })
  async handleSOAPRequest(@Req() request: any): Promise<string> {
    try {
      // Get raw XML body - handle both string and Buffer
      this.logger.debug('Received SOAP request');
      this.logger.debug(`Request body type: ${typeof request.body}, rawBody exists: ${!!request.rawBody}`);

      let xmlBody: string;
      if (typeof request.body === 'string') {
        xmlBody = request.body;
      } else if (request.rawBody && Buffer.isBuffer(request.rawBody)) {
        xmlBody = request.rawBody.toString('utf8');
      } else if (Buffer.isBuffer(request.body)) {
        xmlBody = request.body.toString('utf8');
      } else if (request.body) {
        xmlBody = JSON.stringify(request.body);
      } else {
        throw new BadRequestException('No body received');
      }

      this.logger.debug(`Raw XML length: ${xmlBody?.length || 0}, preview: ${xmlBody?.substring(0, 200) || 'empty'}`);

      // Parse SOAP XML
      const parser = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: '@_',
        removeNSPrefix: true,
      });
      const parsed = parser.parse(xmlBody);

      // Extract SOAP body
      const soapBody = parsed?.Envelope?.Body;
      if (!soapBody) {
        throw new BadRequestException('Invalid SOAP request: missing Body');
      }

      // Determine operation and route to appropriate handler
      if (soapBody.mergeOrderHeaders) {
        return await this.handleMergeOrderHeaders(soapBody.mergeOrderHeaders);
      } else if (soapBody.extractInventory) {
        return await this.handleExtractInventory(soapBody.extractInventory);
      } else if (soapBody.extractShippingManifest) {
        return await this.handleExtractShippingManifest(soapBody.extractShippingManifest);
      } else {
        throw new BadRequestException('Unknown SOAP operation');
      }
    } catch (error) {
      this.logger.error(`Error handling SOAP request: ${error.message}`, error.stack);

      // Return SOAP fault
      const builder = new XMLBuilder({
        ignoreAttributes: false,
        attributeNamePrefix: '@_',
        format: true,
      });

      const fault = {
        's:Envelope': {
          '@_xmlns:s': 'http://schemas.xmlsoap.org/soap/envelope/',
          's:Body': {
            's:Fault': {
              faultcode: 's:Server',
              faultstring: error.message,
            },
          },
        },
      };

      return `<?xml version="1.0" encoding="UTF-8"?>${builder.build(fault)}`;
    }
  }

  private async handleMergeOrderHeaders(operation: any): Promise<string> {
    try {
      this.logger.log('Handling mergeOrderHeaders SOAP operation');
      this.logger.debug(`Operation keys: ${JSON.stringify(Object.keys(operation))}`);
      this.logger.debug(`Full operation structure: ${JSON.stringify(operation).substring(0, 1000)}`);

      // Extract order data from SOAP request
      const orderHeader = operation.arrayOfMergeGeneratedOrderHeader_2?.value;
      if (!orderHeader) {
        this.logger.error(`arrayOfMergeGeneratedOrderHeader_2 structure: ${JSON.stringify(operation.arrayOfMergeGeneratedOrderHeader_2)}`);
        throw new BadRequestException('Missing orderHeader in request');
      }

      // Convert SOAP order to internal format
      const internalOrderRequest: any = {
        orderId: orderHeader.orderId,
        receiver: {
          name: orderHeader.name,
          address1: orderHeader.address1,
          address2: orderHeader.address2 || '',
          city: orderHeader.town,
          province: orderHeader.county || '',
          postalCode: orderHeader.postcode,
          countryCode: orderHeader.country,
          phone: orderHeader.contactPhone || '',
          email: orderHeader.contactEmail || '',
        },
        items: Array.isArray(orderHeader.orderLines?.orderLine)
          ? orderHeader.orderLines.orderLine.map((line: any) => ({
              skuId: line.customerSkuId,
              productDescription: line.customerSkuDesc1 || '',
              customerSkuId: line.customerSkuId,
              qtyOrdered: parseInt(line.qtyOrdered) || 1,
              productPrice: parseFloat(line.productPrice || '0'),
            }))
          : orderHeader.orderLines?.orderLine
          ? [{
              skuId: orderHeader.orderLines.orderLine.customerSkuId,
              productDescription: orderHeader.orderLines.orderLine.customerSkuDesc1 || '',
              customerSkuId: orderHeader.orderLines.orderLine.customerSkuId,
              qtyOrdered: parseInt(orderHeader.orderLines.orderLine.qtyOrdered) || 1,
              productPrice: parseFloat(orderHeader.orderLines.orderLine.productPrice || '0'),
            }]
          : [],
      };

      // Call internal order creation service
      // Use clientId from order header (MA1COMBAT) for consistency with shipping manifest queries
      // Fall back to userId from InterfaceSettings if not available
      const clientId = orderHeader.clientId || operation.InterfaceSettings_1?.userId || 'default_client';
      this.logger.debug(`Using clientId: ${clientId} (from orderHeader.clientId: ${orderHeader.clientId}, InterfaceSettings.userId: ${operation.InterfaceSettings_1?.userId})`);
      const fullRequest: any = {
        orderId: internalOrderRequest.orderId,
        customerOrderNumber: orderHeader.customerOrderNumber || internalOrderRequest.orderId,
        invoiceTotal: parseFloat(orderHeader.invTotal1?.['#text'] || '0'),
        currency: orderHeader.invCurrency || 'USD',
        orderDate: new Date().toISOString(),
        incoterms: orderHeader.incoterms || 'DDP',
        shippingPreference: orderHeader.serviceLevel || 'STANDARD',
        receiver: internalOrderRequest.receiver,
        items: internalOrderRequest.items,
      };
      const result = await this.orderService.createOrder(clientId, fullRequest);

      // Build SOAP response
      const builder = new XMLBuilder({
        ignoreAttributes: false,
        attributeNamePrefix: '@_',
        format: true,
        suppressEmptyNode: true,
      });

      const response = {
        's:Envelope': {
          '@_xmlns:s': 'http://schemas.xmlsoap.org/soap/envelope/',
          '@_xmlns:xsi': 'http://www.w3.org/2001/XMLSchema-instance',
          '@_xmlns:xsd': 'http://www.w3.org/2001/XMLSchema',
          's:Body': {
            mergeOrderHeadersResponse: {
              '@_xmlns': 'http://dcswebservice/wsdl',
              result: {
                success: result.success,
                errorDescription: result.errorDescription || null,
              },
            },
          },
        },
      };

      const xmlResponse = `<?xml version="1.0" encoding="UTF-8"?>${builder.build(response)}`;
      this.logger.debug(`Returning SOAP response: ${xmlResponse.substring(0, 300)}...`);
      return xmlResponse;
    } catch (error) {
      this.logger.error(`Error in handleMergeOrderHeaders: ${error.message}`);
      throw error;
    }
  }

  private async handleExtractInventory(operation: any): Promise<string> {
    this.logger.log('Handling extractInventory SOAP operation');

    const clientId = operation.InterfaceSettings_1?.userId || 'default_client';
    const result = await this.inventoryService.getInventory(clientId);

    const builder = new XMLBuilder({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      format: true,
    });

    const response = {
      's:Envelope': {
        '@_xmlns:s': 'http://schemas.xmlsoap.org/soap/envelope/',
        's:Body': {
          extractInventoryResponse: {
            '@_xmlns': 'http://dcswebservice/wsdl',
            result: {
              success: result.success,
              results: result.results?.map(item => ({
                skuId: item.skuId,
                description: item.description,
                qtyOnHand: item.qtyOnHand,
                qtyAllocated: item.qtyAllocated,
                palletWeight: 0,
                palletHeight: 0,
                palletWidth: 0,
                palletDepth: 0,
              })),
            },
          },
        },
      },
    };

    return `<?xml version="1.0" encoding="UTF-8"?>${builder.build(response)}`;
  }

  private async handleExtractShippingManifest(operation: any): Promise<string> {
    this.logger.log('Handling extractShippingManifest SOAP operation');
    this.logger.debug(`ExtractShippingManifest operation: ${JSON.stringify(operation)}`);

    // Extract order_id and client_id from the where clause
    const whereClause = operation.ExtractParameters_2?.whereClause || '';
    this.logger.debug(`Where clause: ${whereClause}`);
    
    const orderIdMatch = whereClause.match(/order_id\s*=\s*'([^']+)'/i);
    const clientIdMatch = whereClause.match(/client_id\s*=\s*'([^']+)'/i);

    if (!orderIdMatch || !clientIdMatch) {
      this.logger.error(`Failed to parse whereClause: ${whereClause}`);
      throw new BadRequestException('Missing order_id or client_id in where clause');
    }

    const orderId = orderIdMatch[1];
    const clientId = clientIdMatch[1];
    
    this.logger.debug(`Extracted orderId: ${orderId}, clientId: ${clientId}`);

    const result = await this.shipmentService.getShippingManifest(orderId, clientId);
    this.logger.debug(`Shipping manifest result: ${JSON.stringify(result)}`);

    const builder = new XMLBuilder({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      format: true,
    });

    const response = {
      's:Envelope': {
        '@_xmlns:s': 'http://schemas.xmlsoap.org/soap/envelope/',
        's:Body': {
          extractShippingManifestResponse: {
            '@_xmlns': 'http://dcswebservice/wsdl',
            result: result.success ? {
              success: true,
              results: result.shipments?.map(shipment => ({
                orderId: shipment.orderId,
                containerId: 'CONTAINER-001',
                carrierId: shipment.carrier,
                carrierConsignmentId: shipment.trackingNumber,
                serviceLevel: 'STANDARD',
                skuId: 'SKU-001',
                qtyPicked: 1,
                pickedWeight: shipment.weight,
                palletHeight: 0,
                palletWidth: 0,
                palletDepth: 0,
                palletWeight: shipment.weight,
                receiptId: 'RECEIPT-001',
              })),
            } : {
              success: false,
              errorDescription: result.errorDescription,
            },
          },
        },
      },
    };

    return `<?xml version="1.0" encoding="UTF-8"?>${builder.build(response)}`;
  }

  /**
   * Extract Inventory Request
   * Mimics T-Logistics SOAP API: extractInventory
   */
  @Post('inventory')
  @ApiOperation({
    summary: 'Get Inventory',
    description: 'Extract current inventory levels for a specific client',
  })
  @ApiResponse({
    status: 200,
    description: 'Inventory response',
    schema: {
      example: {
        success: true,
        results: [
          {
            skuId: 'SKU-001',
            description: 'Test Product 1',
            qtyOnHand: 100,
            qtyAllocated: 10,
          },
        ],
      },
    },
  })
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
  @ApiOperation({
    summary: 'Create Order',
    description: 'Create a new order in the T-Logistics warehouse system',
  })
  @ApiBody({
    schema: {
      example: {
        orderId: '66063',
        customerOrderNumber: '66063',
        receiver: {
          name: 'John Doe',
          address1: '123 Main Street',
          city: 'New York',
          postalCode: '10001',
          countryCode: 'US',
        },
        items: [
          {
            customerSkuId: 'SKU-001',
            qtyOrdered: 2,
            productPrice: 99.99,
          },
        ],
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Order creation response',
    schema: {
      example: {
        success: true,
        errorDescription: '',
      },
    },
  })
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
  @ApiOperation({
    summary: 'Get Shipping Manifest',
    description: 'Extract shipping and tracking information for a specific order',
  })
  @ApiBody({
    schema: {
      example: {
        order_id: '66063',
        client_id: 'API-CBIP',
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Shipping manifest response',
    schema: {
      example: {
        success: true,
        shipments: [
          {
            orderId: '66063',
            carrier: 'UPS',
            trackingNumber: '1Z999AA00123456784',
            weight: 2.5,
          },
        ],
      },
    },
  })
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
  @Get('health')
  @ApiOperation({
    summary: 'Health Check',
    description: 'Check if the T-Logistics service is running and healthy',
  })
  @ApiResponse({
    status: 200,
    description: 'Service is healthy',
    schema: {
      example: {
        status: 'healthy',
        timestamp: '2026-01-14T16:35:00.000Z',
      },
    },
  })
  async healthCheck(): Promise<{ status: string; timestamp: string }> {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Seed test data
   */
  @Post('admin/seed')
  @ApiOperation({
    summary: 'Seed Test Data',
    description: 'Load test inventory data into the system',
  })
  @ApiResponse({
    status: 201,
    description: 'Test data seeded successfully',
    schema: {
      example: { message: 'Test data seeded successfully' },
    },
  })
  async seed(): Promise<{ message: string }> {
    await this.seedService.seedTestData();
    return { message: 'Test data seeded successfully' };
  }

  /**
   * Reset database
   */
  @Post('admin/reset')
  @ApiOperation({
    summary: 'Reset Database',
    description: 'Clear all data from the database (orders, shipments, inventory, audit logs)',
  })
  @ApiResponse({
    status: 200,
    description: 'Database reset successfully',
    schema: {
      example: { message: 'Database reset successfully' },
    },
  })
  async reset(): Promise<{ message: string }> {
    await this.seedService.resetData();
    return { message: 'Database reset successfully' };
  }

  /**
   * Get Order Tracking
   * Retrieve tracking information for a specific order
   */
  @Post('tracking')
  @ApiOperation({
    summary: 'Get Order Tracking',
    description: 'Get tracking and shipment information for a specific order',
  })
  @ApiBody({
    schema: {
      example: {
        order_id: '66063',
        client_id: 'API-CBIP',
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Order tracking information',
    schema: {
      example: {
        success: true,
        order: {
          order_id: '66063',
          status: 'shipped',
          tracking_number: '1Z00ABC12345678901234567',
          carrier: 'UPS',
          shipped_at: '2026-01-14T16:35:45.000Z',
          items: [
            {
              sku_id: 'SKU-001',
              description: 'Test Product 1',
              quantity: 2,
            },
          ],
        },
        shipment: {
          tracking_number: '1Z00ABC12345678901234567',
          carrier: 'UPS',
          status: 'in_transit',
          tracking_url: 'https://tracking.ups.com/track?tracknum=1Z00ABC12345678901234567',
          picked_at: '2026-01-14T16:35:45.000Z',
          delivery_by: '2026-01-16T23:59:59.000Z',
        },
      },
    },
  })
  async getOrderTracking(
    @Body() request: { order_id: string; client_id: string },
  ): Promise<any> {
    try {
      if (!request.order_id || !request.client_id) {
        throw new Error('order_id and client_id are required');
      }

      const order = await this.orderService.getOrder(
        request.order_id,
        request.client_id,
      );

      if (!order) {
        return {
          success: false,
          errorDescription: `Order not found: ${request.order_id}`,
        };
      }

      return {
        success: true,
        order: {
          order_id: order.order_id,
          status: order.status,
          tracking_number: order.tracking_number || null,
          carrier: order.carrier || null,
          shipped_at: order.shipped_at?.toISOString() || null,
          items: order.items,
        },
        shipment: order.tracking_number
          ? {
              tracking_number: order.tracking_number,
              carrier: order.carrier,
              status: 'in_transit',
              tracking_url: this.generateTrackingUrl(
                order.tracking_number,
                order.carrier,
              ),
              picked_at: order.shipped_at?.toISOString() || null,
              delivery_by: this.calculateDeliveryDate(
                order.shipped_at || new Date(),
              ),
            }
          : null,
      };
    } catch (error) {
      this.logger.error(`Error in getOrderTracking: ${error.message}`);
      return {
        success: false,
        errorDescription: error.message,
      };
    }
  }

  /**
   * Update Order Status
   * Manually update order status (for testing purposes)
   */
  @Post('order/:orderId/status')
  @ApiOperation({
    summary: 'Update Order Status',
    description: 'Manually update order status (created, allocated, picked, packed, shipped)',
  })
  @ApiBody({
    schema: {
      example: {
        client_id: 'API-CBIP',
        status: 'shipped',
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Order status updated',
    schema: {
      example: {
        success: true,
        order: {
          uuid: 'uuid',
          order_id: '66063',
          status: 'shipped',
          tracking_number: '1Z00ABC12345678901234567',
          carrier: 'UPS',
        },
      },
    },
  })
  async updateOrderStatus(
    @Body() request: { client_id: string; status: string },
  ): Promise<any> {
    try {
      if (!request.client_id || !request.status) {
        throw new Error('client_id and status are required');
      }

      // This would be properly implemented with the order ID from the route
      return {
        success: false,
        errorDescription:
          'This endpoint requires orderId in the URL path. Use POST /api/tlogistics-mock/order/{orderId}/status',
      };
    } catch (error) {
      this.logger.error(`Error in updateOrderStatus: ${error.message}`);
      return {
        success: false,
        errorDescription: error.message,
      };
    }
  }

  private extractClientId(request: TLogisticsMockOrderRequest): string {
    // In a real scenario, this would be extracted from authentication headers
    // For now, use a hash of the receiver details to simulate client identification
    return `client_${request.receiver.countryCode}`.toLowerCase();
  }

  private generateTrackingUrl(trackingNumber: string, carrier: string): string {
    const carrierUrls = {
      UPS: `https://tracking.ups.com/track?tracknum=${trackingNumber}`,
      DHL: `https://tracking.dhl.com/tracking?shipmentid=${trackingNumber}`,
      DHP: `https://tracking.dhlparcel.nl/?parcelid=${trackingNumber}`,
      MAERSK: `https://www.maersk.com/tracking?reference=${trackingNumber}`,
      FEDEX: `https://tracking.fedex.com/en/tracking?trackingnumber=${trackingNumber}`,
      TNT: `https://www.tnt.com/express/en/site/tracking.html?searchText=${trackingNumber}`,
      PARCELFORCE: `https://www.parcelforce.com/track-trace?tracking=${trackingNumber}`,
    };

    return (
      carrierUrls[carrier] ||
      `https://tracking.example.com/track?id=${trackingNumber}`
    );
  }

  private calculateDeliveryDate(shippedDate: Date): string {
    // Calculate estimated delivery date (2-5 business days)
    const deliveryDate = new Date(shippedDate);
    const deliveryDays = Math.floor(Math.random() * 4) + 2; // 2-5 days

    // Add business days only (skip weekends)
    let businessDaysAdded = 0;
    while (businessDaysAdded < deliveryDays) {
      deliveryDate.setDate(deliveryDate.getDate() + 1);
      const dayOfWeek = deliveryDate.getDay();
      if (dayOfWeek !== 0 && dayOfWeek !== 6) {
        // Not Sunday (0) or Saturday (6)
        businessDaysAdded++;
      }
    }

    // Set to end of business day (11:59 PM)
    deliveryDate.setHours(23, 59, 59, 0);
    return deliveryDate.toISOString();
  }
}
