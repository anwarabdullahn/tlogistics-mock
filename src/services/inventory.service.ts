import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MockInventory } from '../entities/mock-inventory.entity';
import { MockAuditLog } from '../entities/mock-audit-log.entity';
import {
  TLogisticsMockInventoryItem,
  TLogisticsMockInventoryResponse,
} from '../types/tlogistics-mock.types';
import { DEFAULT_INVENTORY_VARIANCE } from '../constants/tlogistics-mock.constant';

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(
    @InjectRepository(MockInventory)
    private readonly inventoryRepository: Repository<MockInventory>,
    @InjectRepository(MockAuditLog)
    private readonly auditLogRepository: Repository<MockAuditLog>,
  ) {}

  async getInventory(clientId: string): Promise<TLogisticsMockInventoryResponse> {
    try {
      this.logger.debug(`Fetching inventory for client: ${clientId}`);

      const inventory = await this.inventoryRepository.find({
        where: { client_id: clientId },
      });

      if (!inventory || inventory.length === 0) {
        this.logger.warn(`No inventory found for client: ${clientId}`);
        return {
          success: true,
          results: [],
        };
      }

      const results = inventory.map((item) => ({
        skuId: item.sku_id,
        description: item.description,
        qtyOnHand: item.qty_on_hand,
        qtyAllocated: item.qty_allocated,
        palletWeight: item.pallet_weight,
        palletHeight: item.pallet_height,
        palletWidth: item.pallet_width,
        palletDepth: item.pallet_depth,
      }));

      await this.createAuditLog(
        clientId,
        'inventory_sync',
        null,
        'inventory',
        `Retrieved ${inventory.length} SKU(s)`,
      );

      return {
        success: true,
        results,
      };
    } catch (error) {
      this.logger.error(`Error fetching inventory: ${error.message}`, error.stack);
      return {
        success: false,
        errorDescription: error.message,
      };
    }
  }

  async createOrUpdateInventory(
    clientId: string,
    skuId: string,
    description: string,
    qtyOnHand: number,
    qtyAllocated: number,
    palletWeight?: number,
    palletHeight?: number,
    palletWidth?: number,
    palletDepth?: number,
  ): Promise<MockInventory> {
    const existingInventory = await this.inventoryRepository.findOne({
      where: { client_id: clientId, sku_id: skuId },
    });

    if (existingInventory) {
      existingInventory.description = description;
      existingInventory.qty_on_hand = qtyOnHand;
      existingInventory.qty_allocated = qtyAllocated;
      if (palletWeight) existingInventory.pallet_weight = palletWeight;
      if (palletHeight) existingInventory.pallet_height = palletHeight;
      if (palletWidth) existingInventory.pallet_width = palletWidth;
      if (palletDepth) existingInventory.pallet_depth = palletDepth;

      const updated = await this.inventoryRepository.save(existingInventory);
      this.logger.debug(`Updated inventory for SKU: ${skuId}`);
      return updated;
    }

    const newInventory = this.inventoryRepository.create({
      client_id: clientId,
      sku_id: skuId,
      description,
      qty_on_hand: qtyOnHand,
      qty_allocated: qtyAllocated,
      pallet_weight: palletWeight || 0,
      pallet_height: palletHeight || 0,
      pallet_width: palletWidth || 0,
      pallet_depth: palletDepth || 0,
    });

    const saved = await this.inventoryRepository.save(newInventory);
    this.logger.debug(`Created new inventory for SKU: ${skuId}`);
    return saved;
  }

  async simulateInventoryFluctuation(clientId: string): Promise<void> {
    try {
      const inventory = await this.inventoryRepository.find({
        where: { client_id: clientId },
      });

      for (const item of inventory) {
        const variance = (Math.random() - 0.5) * 2 * DEFAULT_INVENTORY_VARIANCE;
        const adjustment = Math.floor(item.qty_on_hand * variance);

        item.qty_on_hand = Math.max(0, item.qty_on_hand + adjustment);
        item.qty_allocated = Math.min(item.qty_allocated, item.qty_on_hand);

        await this.inventoryRepository.save(item);
      }

      this.logger.debug(`Simulated inventory fluctuation for client: ${clientId}`);
    } catch (error) {
      this.logger.error(`Error simulating inventory fluctuation: ${error.message}`, error.stack);
    }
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
