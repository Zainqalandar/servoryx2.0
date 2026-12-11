import { Router } from 'express';
import { parseEnvironment, type Environment } from '../src/configs/environment';
import { createApp } from '../src/app';
import { createLogger } from '../src/shared/logger';
import type { DatabaseStatus } from '../src/configs/database';

export function fixture(
  routes = Router(),
  overrides: Partial<Environment> = {},
  logging = false,
) {
  const config = {
    ...parseEnvironment({ NODE_ENV: 'test', LOG_LEVEL: 'silent' }),
    ...overrides,
  };
  const logs: string[] = [];
  const logger = createLogger(
    { ...config, LOG_LEVEL: logging ? 'info' : 'silent' },
    {
      write: chunk => {
        logs.push(chunk);
      },
    },
  );
  const state = {
    database: { connected: true, transactions: true } as DatabaseStatus,
    draining: false,
  };
  const app = createApp(
    config,
    {
      logger,
      databaseStatus: async () => state.database,
      isDraining: () => state.draining,
    },
    routes,
  );
  return { app, logger, config, logs, state };
}
