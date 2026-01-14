import { Controller, Get, Post, Body, Param, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiParam, ApiQuery } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MockOrder, OrderStatus } from '../entities/mock-order.entity';
import { MockShipment } from '../entities/mock-shipment.entity';
import { MockInventory } from '../entities/mock-inventory.entity';
import { MockAuditLog } from '../entities/mock-audit-log.entity';
import { OrderService } from '../services/order.service';
import { ShipmentService } from '../services/shipment.service';

@Controller('tlogistics-mock/admin')
@ApiTags('Admin & Simulation')
export class AdminController {
  private readonly logger = new Logger(AdminController.name);

  constructor(
    @InjectRepository(MockOrder) private orderRepository: Repository<MockOrder>,
    @InjectRepository(MockShipment) private shipmentRepository: Repository<MockShipment>,
    @InjectRepository(MockInventory) private inventoryRepository: Repository<MockInventory>,
    @InjectRepository(MockAuditLog) private auditLogRepository: Repository<MockAuditLog>,
    private orderService: OrderService,
    private shipmentService: ShipmentService,
  ) {}

  @Get('orders')
  @ApiOperation({
    summary: 'List all orders',
    description: 'Get all orders in the T-Logistics warehouse system with optional status filter',
  })
  @ApiQuery({ name: 'status', required: false, enum: ['created', 'allocated', 'picked', 'packed', 'shipped'] })
  @ApiQuery({ name: 'client_id', required: false, description: 'Filter by client ID' })
  @ApiResponse({
    status: 200,
    description: 'List of orders',
    schema: {
      example: {
        total: 10,
        orders: [{
          uuid: 'uuid',
          order_id: '66063',
          client_id: 'API-CBIP',
          status: 'created',
          tracking_number: null,
          carrier: null,
          created_at: '2026-01-15T10:00:00Z',
        }],
      },
    },
  })
  async getOrders(
    @Query('status') status?: OrderStatus,
    @Query('client_id') clientId?: string,
  ): Promise<any> {
    const where: any = {};
    if (status) where.status = status;
    if (clientId) where.client_id = clientId;

    const orders = await this.orderRepository.find({
      where,
      order: { created_at: 'DESC' },
    });

    return {
      total: orders.length,
      orders: orders.map(o => ({
        uuid: o.uuid,
        order_id: o.order_id,
        client_id: o.client_id,
        customer_order_number: o.customer_order_number,
        status: o.status,
        tracking_number: o.tracking_number,
        carrier: o.carrier,
        shipped_at: o.shipped_at,
        items: o.items,
        receiver: o.receiver_details,
        created_at: o.created_at,
        updated_at: o.updated_at,
      })),
    };
  }

  @Get('orders/:orderId')
  @ApiOperation({
    summary: 'Get order details',
    description: 'Get detailed information about a specific order',
  })
  @ApiParam({ name: 'orderId', description: 'Order ID (not UUID)' })
  @ApiResponse({
    status: 200,
    description: 'Order details',
  })
  async getOrder(@Param('orderId') orderId: string): Promise<any> {
    const order = await this.orderRepository.findOne({
      where: { order_id: orderId },
    });

    if (!order) {
      return { success: false, error: 'Order not found' };
    }

    return { success: true, order };
  }

  @Post('orders/:orderId/progress')
  @ApiOperation({
    summary: 'Progress order to next status',
    description: 'Move order to the next status in the fulfillment pipeline (created → allocated → picked → packed → shipped)',
  })
  @ApiParam({ name: 'orderId', description: 'Order ID' })
  @ApiBody({
    schema: {
      properties: {
        client_id: { type: 'string', default: 'API-CBIP', description: 'Client ID' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Order progressed to next status',
    schema: {
      example: {
        success: true,
        previousStatus: 'created',
        newStatus: 'allocated',
        order: {},
      },
    },
  })
  async progressOrder(
    @Param('orderId') orderId: string,
    @Body() body: { client_id?: string },
  ): Promise<any> {
    const clientId = body.client_id || 'API-CBIP';
    const order = await this.orderRepository.findOne({
      where: { order_id: orderId, client_id: clientId },
    });

    if (!order) {
      return { success: false, error: 'Order not found' };
    }

    const statusPath: OrderStatus[] = ['created', 'allocated', 'picked', 'packed', 'shipped'];
    const currentIndex = statusPath.indexOf(order.status);

    if (currentIndex === -1 || currentIndex >= statusPath.length - 1) {
      return {
        success: false,
        error: `Cannot progress order. Current status: ${order.status}`,
        hint: order.status === 'shipped' ? 'Order is already shipped' : 'Unknown status',
      };
    }

    const nextStatus = statusPath[currentIndex + 1];
    const previousStatus = order.status;

    const updatedOrder = await this.orderService.updateOrderStatus(orderId, clientId, nextStatus);

    return {
      success: true,
      previousStatus,
      newStatus: nextStatus,
      order: {
        uuid: updatedOrder.uuid,
        order_id: updatedOrder.order_id,
        status: updatedOrder.status,
        tracking_number: updatedOrder.tracking_number,
        carrier: updatedOrder.carrier,
        shipped_at: updatedOrder.shipped_at,
      },
    };
  }

  @Post('orders/:orderId/ship')
  @ApiOperation({
    summary: 'Ship order immediately',
    description: 'Skip to shipped status with tracking number. If tracking_number is provided, use it; otherwise generate one.',
  })
  @ApiParam({ name: 'orderId', description: 'Order ID' })
  @ApiBody({
    schema: {
      properties: {
        client_id: { type: 'string', default: 'API-CBIP' },
        carrier: { type: 'string', description: 'Optional carrier override (UPS, DHL, FEDEX, etc.)' },
        tracking_number: { type: 'string', description: 'Optional tracking number. If empty or not provided, one will be generated.' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Order shipped',
    schema: {
      example: {
        success: true,
        order: {
          order_id: '66063',
          status: 'shipped',
          tracking_number: '1Z00ABC12345678901234567',
          carrier: 'UPS',
          shipped_at: '2026-01-15T12:00:00Z',
        },
      },
    },
  })
  async shipOrder(
    @Param('orderId') orderId: string,
    @Body() body: { client_id?: string; carrier?: string; tracking_number?: string },
  ): Promise<any> {
    const clientId = body.client_id || 'API-CBIP';

    try {
      // Pass tracking_number to the service - if empty string or undefined, service will generate one
      const trackingNumber = body.tracking_number && body.tracking_number.trim() !== '' 
        ? body.tracking_number.trim() 
        : undefined;
      
      const updatedOrder = await this.orderService.updateOrderStatus(
        orderId, 
        clientId, 
        'shipped',
        trackingNumber,
        body.carrier,
      );

      return {
        success: true,
        order: {
          uuid: updatedOrder.uuid,
          order_id: updatedOrder.order_id,
          status: updatedOrder.status,
          tracking_number: updatedOrder.tracking_number,
          carrier: updatedOrder.carrier,
          shipped_at: updatedOrder.shipped_at,
        },
      };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  @Post('simulate/process-all')
  @ApiOperation({
    summary: 'Process all orders to shipped',
    description: 'Immediately ship all pending orders (useful for testing)',
  })
  @ApiBody({
    schema: {
      properties: {
        client_id: { type: 'string', default: 'API-CBIP' },
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'All orders processed',
    schema: {
      example: {
        success: true,
        processed: 5,
        orders: [],
      },
    },
  })
  async processAllOrders(@Body() body: { client_id?: string }): Promise<any> {
    const clientId = body.client_id || 'API-CBIP';

    const pendingOrders = await this.orderRepository.find({
      where: [
        { client_id: clientId, status: 'created' as OrderStatus },
        { client_id: clientId, status: 'allocated' as OrderStatus },
        { client_id: clientId, status: 'picked' as OrderStatus },
        { client_id: clientId, status: 'packed' as OrderStatus },
      ],
    });

    const results = [];
    for (const order of pendingOrders) {
      try {
        const updated = await this.orderService.updateOrderStatus(order.order_id, clientId, 'shipped');
        results.push({
          order_id: updated.order_id,
          tracking_number: updated.tracking_number,
          carrier: updated.carrier,
        });
      } catch (error) {
        this.logger.error(`Failed to ship order ${order.order_id}: ${error.message}`);
      }
    }

    return {
      success: true,
      processed: results.length,
      orders: results,
    };
  }

  @Get('shipments')
  @ApiOperation({
    summary: 'List all shipments',
    description: 'Get all shipments/tracking information',
  })
  @ApiResponse({
    status: 200,
    description: 'List of shipments',
  })
  async getShipments(): Promise<any> {
    const shipments = await this.shipmentRepository.find({
      order: { created_at: 'DESC' },
    });

    return {
      total: shipments.length,
      shipments,
    };
  }

  @Get('inventory')
  @ApiOperation({
    summary: 'List inventory',
    description: 'Get current warehouse inventory',
  })
  @ApiResponse({
    status: 200,
    description: 'Inventory list',
  })
  async getInventory(): Promise<any> {
    const inventory = await this.inventoryRepository.find();

    return {
      total: inventory.length,
      inventory,
    };
  }

  @Get('audit-logs')
  @ApiOperation({
    summary: 'List audit logs',
    description: 'Get recent audit logs for debugging',
  })
  @ApiQuery({ name: 'limit', required: false, description: 'Max records to return (default 50)' })
  @ApiResponse({
    status: 200,
    description: 'Audit logs',
  })
  async getAuditLogs(@Query('limit') limit?: number): Promise<any> {
    const logs = await this.auditLogRepository.find({
      order: { created_at: 'DESC' },
      take: limit || 50,
    });

    return {
      total: logs.length,
      logs,
    };
  }

  @Get('stats')
  @ApiOperation({
    summary: 'Get warehouse statistics',
    description: 'Overview of orders, shipments, and inventory',
  })
  @ApiResponse({
    status: 200,
    description: 'Warehouse statistics',
    schema: {
      example: {
        orders: {
          total: 100,
          byStatus: { created: 10, allocated: 20, picked: 15, packed: 5, shipped: 50 },
        },
        shipments: { total: 50 },
        inventory: { totalItems: 1000, totalSKUs: 50 },
      },
    },
  })
  async getStats(): Promise<any> {
    const orders = await this.orderRepository.find();
    const shipments = await this.shipmentRepository.find();
    const inventory = await this.inventoryRepository.find();

    const ordersByStatus = orders.reduce((acc, order) => {
      acc[order.status] = (acc[order.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const totalInventory = inventory.reduce((sum, item) => sum + (item.qty_on_hand || 0), 0);

    return {
      orders: {
        total: orders.length,
        byStatus: ordersByStatus,
      },
      shipments: {
        total: shipments.length,
      },
      inventory: {
        totalItems: totalInventory,
        totalSKUs: inventory.length,
      },
    };
  }
}
