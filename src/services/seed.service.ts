import { Injectable, Logger } from '@nestjs/common';
import { Repository, DataSource } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { v4 as uuidv4 } from 'uuid';
import { faker } from '@faker-js/faker';
import { MockInventory } from '../entities/mock-inventory.entity';
import { MockOrder } from '../entities/mock-order.entity';
import { MockShipment } from '../entities/mock-shipment.entity';
import { MockAuditLog } from '../entities/mock-audit-log.entity';

@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(MockInventory)
    private inventoryRepository: Repository<MockInventory>,
    @InjectRepository(MockOrder)
    private orderRepository: Repository<MockOrder>,
    @InjectRepository(MockShipment)
    private shipmentRepository: Repository<MockShipment>,
    @InjectRepository(MockAuditLog)
    private auditLogRepository: Repository<MockAuditLog>,
    private dataSource: DataSource,
  ) {}

  async seedTestData(): Promise<void> {
    this.logger.log('Starting seed of test data...');
    try {
      // Seed inventory
      await this.seedInventory();
      this.logger.log('✓ Inventory seeded');

      // Note: Orders and shipments will be created by the integration flow
      this.logger.log('✓ Test data seeded successfully');
    } catch (error) {
      this.logger.error(`Failed to seed test data: ${error.message}`);
      throw error;
    }
  }

  async resetData(): Promise<void> {
    this.logger.log('Starting database reset...');
    try {
      const queryRunner = this.dataSource.createQueryRunner();
      await queryRunner.connect();

      // Delete in order of foreign key constraints
      this.logger.log('Clearing audit logs...');
      await queryRunner.query('DELETE FROM mock_audit_logs');

      this.logger.log('Clearing shipments...');
      await queryRunner.query('DELETE FROM mock_shipments');

      this.logger.log('Clearing orders...');
      await queryRunner.query('DELETE FROM mock_orders');

      this.logger.log('Clearing inventory...');
      await queryRunner.query('DELETE FROM mock_inventory');

      await queryRunner.release();
      this.logger.log('✓ Database reset successfully');
    } catch (error) {
      this.logger.error(`Failed to reset database: ${error.message}`);
      throw error;
    }
  }

  private async seedInventory(): Promise<void> {
    const skus = [
      { skuId: 'SKU-001', description: 'Test Product 1', weight: 1.5 },
      { skuId: 'SKU-002', description: 'Test Product 2', weight: 2.0 },
      { skuId: 'SKU-003', description: 'Test Product 3', weight: 0.8 },
      { skuId: 'SKU-004', description: 'Test Product 4', weight: 3.2 },
      { skuId: 'SKU-005', description: 'Test Product 5', weight: 1.2 },
    ];

    for (const sku of skus) {
      const existingSku = await this.inventoryRepository.findOne({
        where: { sku_id: sku.skuId },
      });

      if (!existingSku) {
        await this.inventoryRepository.save({
          id: uuidv4(),
          sku_id: sku.skuId,
          description: sku.description,
          qty_on_hand: faker.number.int({ min: 50, max: 500 }),
          qty_allocated: faker.number.int({ min: 0, max: 50 }),
          weight: sku.weight,
          created_at: new Date(),
          updated_at: new Date(),
        });
      }
    }
  }
}
