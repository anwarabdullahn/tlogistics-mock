import { Module, NestModule, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { HttpModule } from '@nestjs/axios';

import { TLogisticsController } from './controllers/tlogistics.controller';
import { AdminController } from './controllers/admin.controller';
import { XmlBodyParserMiddleware } from './middleware/xml-body-parser.middleware';

import { InventoryService } from './services/inventory.service';
import { OrderService } from './services/order.service';
import { ShipmentService } from './services/shipment.service';
import { CronService } from './services/cron.service';
import { SeedService } from './services/seed.service';

import { MockInventory } from './entities/mock-inventory.entity';
import { MockOrder } from './entities/mock-order.entity';
import { MockShipment } from './entities/mock-shipment.entity';
import { MockAuditLog } from './entities/mock-audit-log.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('DB_HOST', 'localhost'),
        port: configService.get('DB_PORT', 5432),
        username: configService.get('DB_USERNAME', 'postgres'),
        password: configService.get('DB_PASSWORD', 'postgres'),
        database: configService.get('DB_NAME', 'tlogistics_mock'),
        entities: [MockInventory, MockOrder, MockShipment, MockAuditLog],
        synchronize: true,
        logging: configService.get('NODE_ENV') === 'development',
      }),
    }),
    TypeOrmModule.forFeature([
      MockInventory,
      MockOrder,
      MockShipment,
      MockAuditLog,
    ]),
    ScheduleModule.forRoot(),
    HttpModule,
  ],
  controllers: [TLogisticsController, AdminController],
  providers: [
    InventoryService,
    OrderService,
    ShipmentService,
    CronService,
    SeedService,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(XmlBodyParserMiddleware)
      .forRoutes({ path: 'tlogistics-mock', method: RequestMethod.POST });
  }
}
