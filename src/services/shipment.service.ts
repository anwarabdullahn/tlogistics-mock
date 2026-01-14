import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MockShipment, ShipmentStatus } from '../entities/mock-shipment.entity';
import { MockOrder } from '../entities/mock-order.entity';
import { MockAuditLog } from '../entities/mock-audit-log.entity';
import {
  TLogisticsMockShippingManifestItem,
  TLogisticsMockShippingResponse,
} from '../types/tlogistics-mock.types';

@Injectable()
export class ShipmentService {
  private readonly logger = new Logger(ShipmentService.name);

  private readonly shipmentProgressionPath: ShipmentStatus[] = [
    'awaiting_pickup',
    'in_transit',
    'delivered',
  ];

  constructor(
    @InjectRepository(MockShipment)
    private readonly shipmentRepository: Repository<MockShipment>,
    @InjectRepository(MockOrder)
    private readonly orderRepository: Repository<MockOrder>,
    @InjectRepository(MockAuditLog)
    private readonly auditLogRepository: Repository<MockAuditLog>,
  ) {}

  async createShipment(
    clientId: string,
    orderId: string,
    trackingNumber: string,
    carrier: string,
    weight?: number,
  ): Promise<MockShipment> {
    try {
      this.logger.debug(
        `Creating shipment for order ${orderId} with tracking ${trackingNumber}`,
      );

      const existingShipment = await this.shipmentRepository.findOne({
        where: { order_id: orderId, client_id: clientId },
      });

      if (existingShipment) {
        return existingShipment;
      }

      const shipment = this.shipmentRepository.create({
        client_id: clientId,
        order_id: orderId,
        tracking_number: trackingNumber,
        carrier,
        status: 'awaiting_pickup' as ShipmentStatus,
        weight: weight || 0,
        tracking_url: this.generateTrackingUrl(trackingNumber, carrier),
      });

      const savedShipment = await this.shipmentRepository.save(shipment);

      await this.createAuditLog(
        clientId,
        'shipment_updated',
        savedShipment.uuid,
        'shipment',
        `Shipment created with tracking ${trackingNumber}`,
      );

      return savedShipment;
    } catch (error) {
      this.logger.error(`Error creating shipment: ${error.message}`, error.stack);
      throw error;
    }
  }

  async getShippingManifest(
    orderId: string,
    clientId: string,
  ): Promise<TLogisticsMockShippingResponse> {
    try {
      this.logger.debug(`Getting shipping manifest for order: ${orderId}, client: ${clientId}`);

      const order = await this.orderRepository.findOne({
        where: { order_id: orderId, client_id: clientId },
      });

      if (!order) {
        this.logger.warn(`Order not found: ${orderId} for client: ${clientId}`);
        return {
          success: false,
          errorDescription: `Order not found: ${orderId}`,
        };
      }

      this.logger.debug(`Order found: ${order.order_id}, status: ${order.status}, tracking: ${order.tracking_number}`);

      if (order.status !== 'shipped') {
        this.logger.debug(`Order ${orderId} not shipped yet (status: ${order.status})`);
        return {
          success: true,
          shipments: [],
        };
      }

      // Use tracking info from the order directly (tracking is stored on order when shipped)
      if (!order.tracking_number) {
        this.logger.warn(`Order ${orderId} is shipped but has no tracking number`);
        return {
          success: true,
          shipments: [],
        };
      }

      const manifestItem: TLogisticsMockShippingManifestItem = {
        orderId: order.order_id,
        trackingNumber: order.tracking_number,
        carrier: order.carrier || 'UNKNOWN',
        weight: 1.0, // Default weight
        shippedDate: order.shipped_at?.toISOString() || new Date().toISOString(),
      };

      this.logger.debug(`Returning shipping manifest: ${JSON.stringify(manifestItem)}`);

      return {
        success: true,
        shipments: [manifestItem],
      };
    } catch (error) {
      this.logger.error(`Error getting shipping manifest: ${error.message}`);
      return {
        success: false,
        errorDescription: error.message,
      };
    }
  }

  async updateShipmentStatus(
    orderId: string,
    clientId: string,
    newStatus: ShipmentStatus,
  ): Promise<MockShipment> {
    const shipment = await this.shipmentRepository.findOne({
      where: { order_id: orderId, client_id: clientId },
    });

    if (!shipment) {
      throw new Error(`Shipment not found for order: ${orderId}`);
    }

    const previousStatus = shipment.status;
    shipment.status = newStatus;

    if (newStatus === 'in_transit') {
      shipment.pickup_at = new Date();
    } else if (newStatus === 'delivered') {
      shipment.delivered_at = new Date();
    }

    const updated = await this.shipmentRepository.save(shipment);

    await this.createAuditLog(
      clientId,
      'shipment_updated',
      updated.uuid,
      'shipment',
      `Status changed from ${previousStatus} to ${newStatus}`,
    );

    return updated;
  }

  async processShipmentProgression(clientId: string): Promise<void> {
    try {
      const shipments = await this.shipmentRepository.find({
        where: [
          { client_id: clientId, status: 'awaiting_pickup' as ShipmentStatus },
          { client_id: clientId, status: 'in_transit' as ShipmentStatus },
        ],
      });

      for (const shipment of shipments) {
        const currentIndex = this.shipmentProgressionPath.indexOf(shipment.status);
        const timeDifferenceSeconds = (Date.now() - shipment.updated_at.getTime()) / 1000;
        const randomDelay = Math.random() * 90 + 30; // 30-120 seconds

        if (timeDifferenceSeconds >= randomDelay) {
          const nextStatus = this.shipmentProgressionPath[currentIndex + 1];

          if (nextStatus) {
            await this.updateShipmentStatus(shipment.order_id, clientId, nextStatus);
          }
        }
      }

      this.logger.debug(`Processed shipment progression for client: ${clientId}`);
    } catch (error) {
      this.logger.error(`Error processing shipment progression: ${error.message}`, error.stack);
    }
  }

  private generateTrackingUrl(trackingNumber: string, carrier: string): string {
    const carrierUrls = {
      UPS: `https://tracking.ups.com/track?tracknum=${trackingNumber}`,
      DHL: `https://tracking.dhl.com/tracking?shipmentid=${trackingNumber}`,
      DHP: `https://tracking.dhlparcel.nl/?parcelid=${trackingNumber}`,
      MAERSK: `https://www.maersk.com/tracking?reference=${trackingNumber}`,
      FEDEX: `https://tracking.fedex.com/en/tracking?trackingnumber=${trackingNumber}`,
    };

    return (
      carrierUrls[carrier] || `https://tracking.example.com/track?id=${trackingNumber}`
    );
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
