import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { MockInventory } from '../entities/mock-inventory.entity';
import { MockOrder } from '../entities/mock-order.entity';
import { MockShipment } from '../entities/mock-shipment.entity';
import { MockAuditLog } from '../entities/mock-audit-log.entity';

const configService = new ConfigService();

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: configService.get('DB_HOST', 'localhost'),
  port: configService.get('DB_PORT', 5432),
  username: configService.get('DB_USERNAME', 'postgres'),
  password: configService.get('DB_PASSWORD', 'postgres'),
  database: configService.get('DB_NAME', 'tlogistics_mock'),
  entities: [MockInventory, MockOrder, MockShipment, MockAuditLog],
  synchronize: true,
  logging: false,
});
