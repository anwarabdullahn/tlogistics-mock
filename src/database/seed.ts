import { AppDataSource } from './typeorm.config';
import { MockInventory } from '../entities/mock-inventory.entity';

async function seed() {
  try {
    await AppDataSource.initialize();
    console.log('Database initialized');

    const inventoryRepository = AppDataSource.getRepository(MockInventory);

    // Create sample inventory for testing
    const sampleInventory = [
      {
        client_id: 'client_de',
        sku_id: 'SKU-001',
        description: 'Test Product 1',
        qty_on_hand: 100,
        qty_allocated: 20,
        pallet_weight: 1.5,
        pallet_height: 10,
        pallet_width: 10,
        pallet_depth: 10,
      },
      {
        client_id: 'client_de',
        sku_id: 'SKU-002',
        description: 'Test Product 2',
        qty_on_hand: 250,
        qty_allocated: 50,
        pallet_weight: 2.0,
        pallet_height: 15,
        pallet_width: 12,
        pallet_depth: 12,
      },
      {
        client_id: 'client_nl',
        sku_id: 'SKU-003',
        description: 'Test Product 3',
        qty_on_hand: 500,
        qty_allocated: 100,
        pallet_weight: 3.0,
        pallet_height: 20,
        pallet_width: 15,
        pallet_depth: 15,
      },
    ];

    for (const item of sampleInventory) {
      const existing = await inventoryRepository.findOne({
        where: {
          client_id: item.client_id,
          sku_id: item.sku_id,
        },
      });

      if (!existing) {
        await inventoryRepository.save(item);
        console.log(`Created inventory: ${item.client_id} - ${item.sku_id}`);
      }
    }

    console.log('Seed completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  }
}

seed();
