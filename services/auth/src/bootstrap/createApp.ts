import express, { Express, Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import mongoose from 'mongoose';
import { createLogger, createExpressHttpLogger } from '@vibegrid/logger';
import { ServiceContainer } from './container';
import { createAuthRouter } from '../interface/http/routes/auth.routes';
import { createAdminRouter } from '../interface/http/routes/admin.routes';
import { globalErrorHandler } from '../interface/http/middleware/globalErrorHandler';
import { NotFoundError } from '../application/errors/errors';

const authLogger = createLogger('vibegrid-auth');

export function createApp(container: ServiceContainer): Express {
  const app = express();

  app.set('trust proxy', 1); // Trust Nginx / API Gateway proxy headers

  app.use(createExpressHttpLogger(authLogger, 'vibegrid-auth'));
  app.use(express.json());
  app.use(cookieParser());

  const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:8000,http://localhost:8001,https://vibegrid.manakhly.tech,https://www.vibegrid.manakhly.tech')
    .split(',')
    .map(o => o.trim());

  app.use(cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, server-to-server)
      if (!origin || allowedOrigins.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
        callback(null, true);
      } else {
        callback(new Error(`CORS blocked for origin: ${origin}`));
      }
    },
    credentials: true,
  }));

  // Liveness Check Endpoint
  app.get(['/health', '/healthz'], (req, res) => {
    res.status(200).json({ status: 'ok', service: 'auth-microservice' });
  });

  // Readiness Check Endpoint (verifies DB readiness)
  app.get(['/ready', '/readyz'], (req, res) => {
    const isDbConnected = mongoose.connection.readyState === 1;
    if (isDbConnected) {
      res.status(200).json({ status: 'ready', database: 'connected' });
    } else {
      res.status(503).json({ status: 'not_ready', database: 'disconnected' });
    }
  });

  // Create HTTP Routers
  const authRouter = createAuthRouter(
    container.authController,
    container.oauthController,
    container.protectMiddleware
  );
  const adminRouter = createAdminRouter(
    container.adminUserController,
    container.protectMiddleware
  );

  // Mount Routers (Specific routes before generic)
  app.use('/api/auth/admin', adminRouter);
  app.use('/api/auth', authRouter);

  // 404 Not Found Middleware - forwards typed NotFoundError
  app.all('*', (req: Request, _res: Response, next: NextFunction) => {
    next(new NotFoundError(`Route ${req.originalUrl} not found`));
  });

  // Global Error Handler (MUST be registered last)
  app.use(globalErrorHandler);

  return app;
}
