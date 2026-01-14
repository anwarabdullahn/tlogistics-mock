import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CRON_EVERY_30_SECONDS } from '../constants/tlogistics-mock.constant';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MockOrder } from '../entities/mock-order.entity';
import { InventoryService } from './inventory.service';
import { OrderService } from './order.service';
import { ShipmentService } from './shipment.service';

@Injectable()
export class CronService {
  private readonly logger = new Logger(CronService.name);

  constructor(
    @InjectRepository(MockOrder)
    private readonly orderRepository: Repository<MockOrder>,
    private readonly inventoryService: InventoryService,
    private readonly orderService: OrderService,
    private readonly shipmentService: ShipmentService,
  ) {}

  /**
   * Runs every 30 seconds
   * - Processes order state transitions
   * - Processes shipment state transitions
   * - Simulates inventory fluctuations
   */
  @Cron(CRON_EVERY_30_SECONDS)
  async processMockData(): Promise<void> {
    try {
      this.logger.debug('Starting cron job: processMockData');

      const clients = await this.orderRepository
        .createQueryBuilder('order')
        .select('DISTINCT order.client_id', 'client_id')
        .getRawMany();

      for (const { client_id } of clients) {
        await this.orderService.processOrderProgression(client_id);
        await this.shipmentService.processShipmentProgression(client_id);
        await this.inventoryService.simulateInventoryFluctuation(client_id);
      }

      this.logger.debug('Cron job completed: processMockData');
    } catch (error) {
      this.logger.error(
        `Error in cron job processMockData: ${error.message}`,
        error.stack,
      );
    }
  }
}
