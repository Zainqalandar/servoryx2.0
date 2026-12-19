import { createAdminRecords } from './modules/moderation/records';
import { createReports } from './modules/moderation/reports';
import { moderationRoutes } from './modules/moderation/routes';
import { Router } from 'express';
import { createActivityRecorder } from './modules/analytics/activity';
import { analyticsRoutes } from './modules/analytics/routes';
import { createAnalyticsService } from './modules/analytics/service';
import { discoveryRoutes } from './modules/discovery/routes';
import { createDiscoveryService } from './modules/discovery/service';
import { createDatabaseIndexes, createModels } from './shared/persistence/models';
import { createAuthService } from './modules/auth/service';
import { createCloudinaryProvider } from './integrations/cloudinary';
import { managerAccessRoutes } from './modules/access/routes';
import { createManagerAccessService } from './modules/access/service';
import { catalogueRoutes } from './modules/catalogues/routes';
import { createCatalogueService } from './modules/catalogues/service';
import { companyRoutes } from './modules/companies/routes';
import { createCompanyService } from './modules/companies/service';
import { createMediaService } from './modules/media/service';
import { mediaRoutes } from './modules/media/routes';
import { inquiryRoutes } from './modules/inquiries/routes';
import { createInquiryService } from './modules/inquiries/service';
import { createRealtimeGateway } from './modules/realtime/gateway';
import { createPushProvider } from './integrations/push';
import { createNotificationWorker } from './modules/notifications/worker';
import { notificationRoutes } from './modules/notifications/routes';
import { createNotificationService } from './modules/notifications/service';
import { reviewRoutes } from './modules/reviews/routes';
import { createReviewService } from './modules/reviews/service';
import { showcaseRoutes } from './modules/showcase/routes';
import { createShowcaseService } from './modules/showcase/service';
import { authRoutes } from './modules/auth/routes';
import { createServer, type RequestListener, type Server } from 'node:http';
import type { Logger } from 'pino';
import type { Environment } from './configs/environment';
import { createDatabase, type Database } from './configs/database';
import { createApp } from './app';
import { AppError } from './shared/errors';
import { createDemoMediaReader } from './modules/media/demo-media';

/** HTTP ownership and bounded draining, also usable with a real listener in tests. */
export async function listenHttp(
  listener: RequestListener,
  config: Environment,
  logger: Logger,
  beginDrain: () => void,
  disconnect: () => Promise<void>,
  attach?: (server: Server) => () => void,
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
  const stopGateway = attach?.(server);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.PORT, config.HOST, () => {
      server.off('error', reject);
      resolve();
    });
  }).catch(error => {
    stopGateway?.();
    throw error;
  });
  let stopping: Promise<boolean> | undefined;
  function shutdown(): Promise<boolean> {
    if (stopping) return stopping;
    beginDrain();
    stopGateway?.();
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
    let realtime: ReturnType<typeof createRealtimeGateway> | undefined;
    let notifications: ReturnType<typeof createNotificationWorker> | undefined;
    if (database.connection && status.transactions) {
      const models = createModels(database.connection);
      // Prepare the collections and constraints used in account and company transactions.
      for (const model of [
        models.accounts,
        models.authSessions,
        models.mediaAssets,
        models.companies,
        models.verificationSubmissions,
        models.auditLogs,
        models.businesses,
        models.branches,
        models.services,
        models.branchServices,
        models.serviceCategories,
        models.reviews,
        models.reports,
        models.activityEvents,
        models.productListings,
        models.portfolioPosts,
        models.managerInvitations,
        models.companyMemberships,
        models.accessGrants,
        models.inquiries,
        models.inquiryReads,
        models.messages,
        models.pendingEvents,
        models.notifications,
        models.deviceRegistrations,
        models.pushDeliveries,
      ]) {
        await model.createCollection();
        await model.createIndexes();
      }
      const auth = createAuthService(
        database.connection,
        models,
        config,
        familyId => realtime?.sessionRevoked(familyId),
      );
      if (config.NOTIFICATION_WORKER_MODE === 'embedded')
        notifications = createNotificationWorker(models, createPushProvider(config), logger);
      routes.use(notificationRoutes(
        createNotificationService(database.connection, models, !!config.FCM_PROJECT_ID),
        auth.authenticateSession,
      ));
      const media = createMediaService(
        models,
        createCloudinaryProvider(config),
        logger,
        createDemoMediaReader(config, database.connection.name),
      );
      const inquiries = createInquiryService(
        database.connection,
        models,
        media,
      );
      realtime = createRealtimeGateway(config, auth, inquiries, logger);
      const recordView = createActivityRecorder(models, logger);
      routes.use(analyticsRoutes(createAnalyticsService(database.connection, models), auth.authenticate));
      routes.use(discoveryRoutes(createDiscoveryService(models), recordView));
      routes.use(reviewRoutes(createReviewService(database.connection, models), auth.authenticate));
      routes.use(showcaseRoutes(createShowcaseService(database.connection, models, media), auth.authenticate, recordView));
      routes.use(authRoutes(auth, logger));
      routes.use(mediaRoutes(media, auth.authenticate, logger));
      routes.use(inquiryRoutes(inquiries, auth.authenticate, realtime.publish));
      const companies = createCompanyService(database.connection, models, media);
      routes.use(companyRoutes(companies, auth.authenticate));
      const records = createAdminRecords(database.connection, models, realtime.moderationChanged);
      const reports = createReports(database.connection, models, records, media);
      routes.use(moderationRoutes(records, reports, companies, media, auth.authenticate));
      const catalogue = createCatalogueService(
        database.connection,
        models,
        media,
      );
      routes.use(catalogueRoutes(catalogue, auth.authenticate));
      routes.use(catalogueRoutes(catalogue, auth.authenticate, 'MANAGER'));
      routes.use(
        managerAccessRoutes(
          createManagerAccessService(
            database.connection,
            models,
            realtime.permissionChanged,
            config.APP_LINK_ORIGIN,
          ),
          auth.authenticate,
          logger,
        ),
      );
    } else if (database.connection) {
      routes.use(
        [
          '/auth',
          '/me',
          '/media',
          '/owner/company',
          '/owner/businesses',
          '/owner/invitations',
          '/owner/memberships',
          '/manager',
          '/invitations',
          '/inquiries',
          '/notifications',
          '/notification-devices',
          '/company/feedback',
          '/company/analytics',
          '/company/showcase',
          '/public',
          '/reports',
          '/admin',
        ],
        (_req, _res, next) =>
          next(
            new AppError(
              503,
              'NOT_READY',
              'A transaction-capable database is required for application data operations.',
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
      async () => {
        await notifications?.stop();
        await database.disconnect();
      },
      realtime &&
        (server => {
          realtime!.attach(server);
          return realtime!.stop;
        }),
    );
    notifications?.start();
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


/** A separate process owns the existing leased outbox and exposes internal probes. */
export async function startWorker(
  config: Environment,
  logger: Logger,
  database: Database = createDatabase(config.MONGODB_URI),
) {
  let draining = false;
  try {
    await database.connect();
    const status = await database.status();
    if (!database.connection || !status.connected || !status.transactions)
      throw new AppError(503, 'NOT_READY', 'The notification worker needs a transaction-capable database.');
    const models = createModels(database.connection);
    await createDatabaseIndexes(models);
    const worker = createNotificationWorker(models, createPushProvider(config), logger);
    const probes = createApp(config, {
      logger, databaseStatus: () => database.status(), isDraining: () => draining,
    });
    const runtime = await listenHttp(
      probes, config, logger, () => { draining = true; },
      async () => {
        await worker.stop();
        await database.disconnect();
      },
    );
    worker.start();
    logger.info({ event: 'notification_worker_started' }, 'Notification worker started');
    return runtime;
  } catch (error) {
    await database.disconnect().catch(() => undefined);
    throw error;
  }
}
