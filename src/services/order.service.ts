import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MockOrder, OrderStatus } from '../entities/mock-order.entity';
import { MockAuditLog } from '../entities/mock-audit-log.entity';
import {
  TLogisticsMockOrderRequest,
  TLogisticsMockOrderResponse,
} from '../types/tlogistics-mock.types';
import { DEFAULT_PROCESSING_TIME_MINUTES } from '../constants/tlogistics-mock.constant';

@Injectable()
export class OrderService {
  private readonly logger = new Logger(OrderService.name);

  private readonly orderProgressionPath: OrderStatus[] = [
    'created',
    'allocated',
    'picked',
    'packed',
    'shipped',
  ];

  constructor(
    @InjectRepository(MockOrder)
    private readonly orderRepository: Repository<MockOrder>,
    @InjectRepository(MockAuditLog)
    private readonly auditLogRepository: Repository<MockAuditLog>,
  ) {}

  async createOrder(
    clientId: string,
    orderData: TLogisticsMockOrderRequest,
  ): Promise<TLogisticsMockOrderResponse> {
    try {
      this.logger.debug(`Creating order: ${orderData.orderId} for client: ${clientId}`);

      const existingOrder = await this.orderRepository.findOne({
        where: { order_id: orderData.orderId, client_id: clientId },
      });

      if (existingOrder) {
        return {
          success: true,
          orderId: existingOrder.order_id,
          warehouseOrderId: existingOrder.uuid,
        };
      }

      const order = this.orderRepository.create({
        client_id: clientId,
        order_id: orderData.orderId,
        customer_order_number: orderData.customerOrderNumber,
        status: 'created' as OrderStatus,
        receiver_details: {
          name: orderData.receiver.name,
          email: orderData.receiver.email,
          phone: orderData.receiver.phone,
          address1: orderData.receiver.address1,
          address2: orderData.receiver.address2,
          postal_code: orderData.receiver.postalCode,
          city: orderData.receiver.city,
          province: orderData.receiver.province,
          country_code: orderData.receiver.countryCode,
        },
        items: orderData.items.map((item) => ({
          sku_id: item.skuId,
          description: item.productDescription,
          quantity: item.qtyOrdered,
          price: item.productPrice,
        })),
        invoice_total: orderData.invoiceTotal,
        currency: orderData.currency,
        shipping_preference: orderData.shippingPreference,
      });

      const savedOrder = await this.orderRepository.save(order);

      await this.createAuditLog(
        clientId,
        'order_created',
        savedOrder.uuid,
        'order',
        `Order created: ${orderData.customerOrderNumber}`,
      );

      this.logger.debug(`Order created successfully: ${savedOrder.order_id}`);

      return {
        success: true,
        orderId: savedOrder.order_id,
        warehouseOrderId: savedOrder.uuid,
      };
    } catch (error) {
      this.logger.error(`Error creating order: ${error.message}`, error.stack);
      return {
        success: false,
        errorDescription: error.message,
      };
    }
  }

  async getOrder(orderId: string, clientId: string): Promise<MockOrder> {
    return this.orderRepository.findOne({
      where: { order_id: orderId, client_id: clientId },
    });
  }

  async updateOrderStatus(
    orderId: string,
    clientId: string,
    newStatus: OrderStatus,
    trackingNumber?: string,
    carrier?: string,
  ): Promise<MockOrder> {
    const order = await this.getOrder(orderId, clientId);

    if (!order) {
      throw new Error(`Order not found: ${orderId}`);
    }

    const previousStatus = order.status;
    order.status = newStatus;

    if (newStatus === 'shipped') {
      order.shipped_at = new Date();
      // Use provided tracking number or generate one
      order.tracking_number = trackingNumber || this.generateTrackingNumber();
      // Use provided carrier or select random one
      order.carrier = carrier || this.selectRandomCarrier();
    }

    const updated = await this.orderRepository.save(order);

    await this.createAuditLog(
      clientId,
      'order_updated',
      updated.uuid,
      'order',
      `Status changed from ${previousStatus} to ${newStatus}${trackingNumber ? ` with tracking: ${trackingNumber}` : ''}`,
    );

    this.logger.debug(`Order ${orderId} status updated to: ${newStatus}, tracking: ${order.tracking_number}`);

    return updated;
  }

  async processOrderProgression(clientId: string): Promise<void> {
    try {
      const orders = await this.orderRepository.find({
        where: [
          { client_id: clientId, status: 'created' as OrderStatus },
          { client_id: clientId, status: 'allocated' as OrderStatus },
          { client_id: clientId, status: 'picked' as OrderStatus },
          { client_id: clientId, status: 'packed' as OrderStatus },
        ],
      });

      for (const order of orders) {
        const currentIndex = this.orderProgressionPath.indexOf(order.status);
        const timeDifferenceMinutes = (Date.now() - order.updated_at.getTime()) / 1000 / 60;

        if (timeDifferenceMinutes >= DEFAULT_PROCESSING_TIME_MINUTES) {
          const nextStatus = this.orderProgressionPath[currentIndex + 1];

          if (nextStatus) {
            await this.updateOrderStatus(order.order_id, clientId, nextStatus);
          }
        }
      }

      this.logger.debug(`Processed order progression for client: ${clientId}`);
    } catch (error) {
      this.logger.error(`Error processing order progression: ${error.message}`, error.stack);
    }
  }

  private generateTrackingNumber(): string {
    // Generate various tracking number formats to test different scenarios
    const formats = [
      // Standard TLogistics format (no leading zeros)
      () => `TL${Date.now()}${Math.random().toString(36).substring(7).toUpperCase()}`,
      // UPS format with leading zeros
      () => `1Z${this.generateRandomAlphaNumeric(8)}${this.generateZeroPaddedNumber(10)}`,
      // DHL format with leading zeros
      () => `${this.generateZeroPaddedNumber(10)}`,
      // FEDEX format with leading zeros
      () => `${this.generateZeroPaddedNumber(12)}`,
      // Generic format with mixed
      () => `PKG${this.generateZeroPaddedNumber(10)}${this.generateRandomAlphaNumeric(4)}`,
    ];

    const randomFormat = formats[Math.floor(Math.random() * formats.length)];
    return randomFormat();
  }

  private generateZeroPaddedNumber(length: number): string {
    // Generate a number with potential leading zeros
    const randomNum = Math.floor(Math.random() * Math.pow(10, length));
    return randomNum.toString().padStart(length, '0');
  }

  private generateRandomAlphaNumeric(length: number): string {
    return Math.random().toString(36).substring(2, 2 + length).toUpperCase();
  }

  private selectRandomCarrier(): string {
    const carriers = ['UPS', 'DHL', 'DHP', 'MAERSK', 'FEDEX', 'TNT', 'PARCELFORCE'];
    return carriers[Math.floor(Math.random() * carriers.length)];
  }

  private async createAuditLog(
    clientId: string,
    action: string,
    entityId: string,
    entityType: string,
    description: string,
  ): Promise<void> {
    try {
      await this.auditLogRepository.save({
        client_id: clientId,
        action: action as any,
        entity_id: entityId,
        entity_type: entityType,
        description,
      });
    } catch (error) {
      this.logger.warn(`Failed to create audit log: ${error.message}`);
    }
  }
}
