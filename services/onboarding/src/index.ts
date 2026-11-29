import express from 'express';
import Redis from 'ioredis';
import { execSync } from 'child_process';
import { PrismaClient } from '@prisma/client';
import { createLogger } from '@vibegrid/logger';
import { loadAndValidateOnboardingConfig } from './config/env.config';
import { PrismaProfileRepository } from './infrastructure/persistence/PrismaProfileRepository';
import { RedisIdempotencyRepository } from './infrastructure/persistence/RedisIdempotencyRepository';
import { ProcessOnboardingEventUseCase } from './application/use-cases/ProcessOnboardingEvent.usecase';
import { RabbitMQConsumer } from './infrastructure/messaging/RabbitMQConsumer';
import { HealthController } from './interface/controllers/HealthController';

const logger = createLogger('vibegrid-onboarding');

async function bootstrap() {
  const config = loadAndValidateOnboardingConfig();

  logger.info('🚀 Starting VibeGrid Onboarding Worker...');

  // 1. Express HTTP Server — starts FIRST so healthchecks pass immediately
  const app = express();
  app.use(express.json());
  app.get('/health', HealthController.getHealth);

  const server = app.listen(config.port, () => {
    logger.info(`✅ Onboarding Worker health server running on port ${config.port}`);
  });

  // 2. Auto Push Prisma Schema (for Dev / Bootstrap)
  if (config.prismaDbPush) {
    try {
      logger.info('🔄 Syncing PostgreSQL schema with Prisma...');
      execSync('npx prisma db push --accept-data-loss', {
        stdio: 'inherit',
        cwd: process.cwd(),
        env: { ...process.env, DATABASE_URL: config.databaseUrl },
      });
      logger.info('✅ PostgreSQL schema updated successfully!');
    } catch (pushErr: any) {
      logger.warn('⚠️ Prisma db push warning', { error: pushErr?.message || pushErr });
    }
  }

  // 3. Redis & Prisma Connections
  const redisClient = new Redis(config.redisUrl);
  redisClient.on('connect', () => logger.info('✅ Connected to Redis for Onboarding Idempotency'));
  redisClient.on('error', (err) => logger.error('❌ Redis Connection Error', { error: err }));

  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: config.databaseUrl,
      },
    },
  });

  // 4. Application Repositories & Use Cases
  const profileRepo = new PrismaProfileRepository(prisma);
  const idempotencyRepo = new RedisIdempotencyRepository(redisClient);
  const processOnboardingUseCase = new ProcessOnboardingEventUseCase(profileRepo, idempotencyRepo);

  // 5. RabbitMQ Consumer — connects asynchronously after HTTP server is live
  const rabbitConsumer = new RabbitMQConsumer(
    {
      url: config.rabbitUrl,
      exchange: 'domain.events',
      queue: 'q.user.onboarding',
      dlxExchange: 'dlx.domain.events',
      dlxQueue: 'q.dlq',
      prefetch: 10,
    },
    processOnboardingUseCase
  );

  await rabbitConsumer.start().catch((err) => {
    logger.error('❌ Failed to start RabbitMQ Onboarding Consumer', { error: err });
  });

  // Graceful Shutdown
  const shutdown = async () => {
    logger.info('🛑 Shutting down Onboarding Worker...');
    server.close();
    await rabbitConsumer.stop();
    await prisma.$disconnect();
    redisClient.disconnect();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap().catch((err) => {
  logger.error('💥 Fatal Onboarding Worker Bootstrap Error', { error: err });
  process.exit(1);
});
