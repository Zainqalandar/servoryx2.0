import dotenv from 'dotenv';
import { ConfigurationError, parseEnvironment } from './configs/environment';
import { createLogger } from './shared/logger';
import { mapError } from './shared/errors';
import { startServer } from './runtime';

async function main(): Promise<void> {
  dotenv.config({ quiet: true });
  let config;
  try {
    config = parseEnvironment(process.env);
  } catch (error) {
    const logger = createLogger({ NODE_ENV: 'production', LOG_LEVEL: 'error' });
    logger.error(
      {
        event: 'configuration_invalid',
        fields: error instanceof ConfigurationError ? error.fields : [],
      },
      'Configuration validation failed',
    );
    process.exitCode = 1;
    return;
  }
  const logger = createLogger(config);
  try {
    const runtime = await startServer(config, logger);
    let terminating = false;
    const stop = (fatal: boolean) => {
      if (terminating) return;
      terminating = true;
      void runtime.shutdown().then(clean => {
        process.exitCode = fatal || !clean ? 1 : 0;
        // A hung disconnect or fatal runtime error must not keep serving/running.
        if (fatal || !clean) process.exit(1);
      });
    };
    process.on('SIGTERM', () => stop(false));
    process.on('SIGINT', () => stop(false));
    process.on('uncaughtException', () => {
      logger.fatal({ event: 'uncaught_exception' }, 'Fatal runtime error');
      stop(true);
    });
    process.on('unhandledRejection', () => {
      logger.fatal({ event: 'unhandled_rejection' }, 'Fatal runtime error');
      stop(true);
    });
  } catch (error) {
    logger.error(
      { event: 'startup_failed', errorCode: mapError(error).code },
      'API startup failed',
    );
    process.exitCode = 1;
  }
}
void main();
