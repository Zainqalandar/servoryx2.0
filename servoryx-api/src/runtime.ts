import { Router } from 'express';
import { createModels } from './shared/persistence/models';
import { createAuthService } from './modules/auth/service';
import { createCloudinaryProvider } from './integrations/cloudinary';
import { createMediaService } from './modules/media/service';
import { mediaRoutes } from './modules/media/routes';
import { authRoutes } from './modules/auth/routes';
import { createServer, type RequestListener } from 'node:http';
import type { Logger } from 'pino';
import type { Environment } from './configs/environment';
import { createDatabase, type Database } from './configs/database';
import { createApp } from './app';
import { AppError } from './shared/errors';

/** HTTP ownership and bounded draining, also usable with a real listener in tests. */
export async function listenHttp(
  listener: RequestListener,
  config: Environment,
  logger: Logger,
  beginDrain: () => void,
  disconnect: () => Promise<void>,
) {
  const server = createServer(
    {
      maxHeaderSize: 8192,
      requestTimeout: 15000,
      headersTimeout: 10000,
      keepAliveTimeout: 5000,
    },
    listener,
  );
  server.setTimeout(30000, socket => socket.destroy());
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.PORT, config.HOST, () => {
      server.off('error', reject);
      resolve();
    });
  });
  let stopping: Promise<boolean> | undefined;
  function shutdown(): Promise<boolean> {
    if (stopping) return stopping;
    beginDrain();
    stopping = new Promise<boolean>(resolve => {
      let expired = false;
      let closingDatabase: Promise<void> | undefined;
      const closeDatabase = () =>
        (closingDatabase ??= Promise.resolve().then(disconnect));
      const deadline = setTimeout(() => {
        expired = true;
        server.closeAllConnections();
        void closeDatabase().catch(() => undefined);
        logger.error(
          { event: 'shutdown_deadline' },
          'Shutdown deadline exceeded',
        );
        resolve(false);
      }, config.SHUTDOWN_TIMEOUT_MS);
      server.close(async error => {
        try {
          await closeDatabase();
          clearTimeout(deadline);
          if (expired) return;
          if (error) throw error;
          logger.info(
            { event: 'shutdown_complete' },
            'HTTP and database connections closed',
          );
          resolve(true);
        } catch {
          clearTimeout(deadline);
          if (expired) return;
          logger.error(
            { event: 'shutdown_failed' },
            'Could not close runtime cleanly',
          );
          resolve(false);
        }
      });
      server.closeIdleConnections();
    });
    return stopping;
  }
  return { server, shutdown };
}

export async function startServer(
  config: Environment,
  logger: Logger,
  database: Database = createDatabase(config.MONGODB_URI),
) {
  let draining = false;
  try {
    await database.connect();
    const status = await database.status();
    if (!status.connected)
      throw new AppError(
        503,
        'DATABASE_UNAVAILABLE',
        'Database is temporarily unavailable.',
      );
    if (config.NODE_ENV === 'production' && !status.transactions)
      throw new AppError(
        503,
        'NOT_READY',
        'A transaction-capable database is required.',
      );
    const routes = Router();
    if (database.connection && status.transactions) {
      const models = createModels(database.connection);
      // Ensure auth and upload indexes exist before accepting requests.
      for (const model of [
        models.accounts,
        models.authSessions,
        models.mediaAssets,
      ]) {
        await model.createCollection();
        await model.createIndexes();
      }
      const auth = createAuthService(database.connection, models, config);
      routes.use(authRoutes(auth, logger));
      routes.use(
        mediaRoutes(
          createMediaService(models, createCloudinaryProvider(config), logger),
          auth.authenticate,
          logger,
        ),
      );
    } else if (database.connection) {
      routes.use(['/auth', '/me', '/media'], (_req, _res, next) =>
        next(
          new AppError(
            503,
            'NOT_READY',
            'A transaction-capable database is required for account and media operations.',
          ),
        ),
      );
    }
    const app = createApp(
      config,
      {
        logger,
        databaseStatus: () => database.status(),
        isDraining: () => draining,
      },
      routes,
    );
    const runtime = await listenHttp(
      app,
      config,
      logger,
      () => {
        draining = true;
      },
      () => database.disconnect(),
    );
    const address = runtime.server.address();
    logger.info(
      {
        event: 'server_started',
        port:
          typeof address === 'object' && address !== null
            ? address.port
            : config.PORT,
        transactions: status.transactions,
      },
      'HTTP server listening',
    );
    return runtime;
  } catch (error) {
    await database.disconnect().catch(() => undefined);
    throw error;
  }
}
