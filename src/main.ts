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
    .setDescription('Mock T-Logistics API for testing and integration')
    .setVersion('1.0.0')
    .addTag('T-Logistics', 'Mock T-Logistics endpoints')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  await app.listen(port);
  console.log(`${appName} running on port ${port}`);
  console.log(`Documentation available at http://localhost:${port}/docs`);
}

bootstrap();
