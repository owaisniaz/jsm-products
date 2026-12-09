
import { join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, ObserveInstrument } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    {
      instrument: ObserveInstrument,
    },
  );

  const config = app.get(ConfigService);

  const port = config.getOrThrow<number>('PORT');
  const clientOrigin = config.getOrThrow<string>('CLIENT_ORIGIN');
  const allowedClientOrigins = [clientOrigin];
  if (config.getOrThrow<string>('NODE_ENV') === 'development') {
    const localOrigin = new URL(clientOrigin);
    if (localOrigin.hostname === 'localhost') {
      localOrigin.hostname = '127.0.0.1';
      allowedClientOrigins.push(localOrigin.origin);
    } else if (localOrigin.hostname === '127.0.0.1') {
      localOrigin.hostname = 'localhost';
      allowedClientOrigins.push(localOrigin.origin);
    }
  }

  console.log('Backend PORT:', port);
  console.log('Client Origin:', clientOrigin);

  app.setGlobalPrefix('api/v1');

  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
  });

  app.enableCors({
    origin: allowedClientOrigins,
    credentials: true,
  });

  await app.listen(port);

  console.log(`Backend running at http://localhost:${port}`);
  console.log(`API URL: http://localhost:${port}/api/v1`);
}

await bootstrap();
