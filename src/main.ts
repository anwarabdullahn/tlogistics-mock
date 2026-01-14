import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const port = process.env.PORT || 3010;
  const appName = process.env.APP_NAME || 'T-Logistics Mock Service';

  // Global prefix
  app.setGlobalPrefix('api');

  // Enable CORS
  app.enableCors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle(appName)
    .setDescription(`
## T-Logistics Warehouse Mock Service

This service simulates the T-Logistics warehouse management system for testing and development purposes.

### Available APIs

- **SOAP API** - Production-like SOAP/XML endpoints for order management
- **Admin & Simulation** - REST endpoints for testing and debugging

### Order Flow

Orders progress through the following statuses:
1. \`created\` - Order received and validated
2. \`allocated\` - Inventory reserved
3. \`picked\` - Items picked from warehouse
4. \`packed\` - Order packed for shipping
5. \`shipped\` - Order dispatched with tracking number

### Supported Carriers

UPS, DHL, FEDEX, TNT, PARCELFORCE, MAERSK
    `)
    .setVersion('1.0.0')
    .addTag('T-Logistics SOAP API', 'Production-like SOAP/XML endpoints for warehouse operations')
    .addTag('Admin & Simulation', 'REST endpoints for testing, debugging, and order simulation')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: 'T-Logistics Mock API',
    customfavIcon: 'https://nestjs.com/img/logo_text.svg',
    customCss: '.swagger-ui .topbar { display: none }',
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'list',
      filter: true,
      showRequestDuration: true,
    },
  });

  await app.listen(port);
  console.log(`${appName} running on port ${port}`);
  console.log(`Documentation available at http://localhost:${port}/docs`);
}

bootstrap();
