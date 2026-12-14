import dotenv from 'dotenv';
import { ConfigurationError } from './configs/environment';
import { createLogger } from './shared/logger';
import { mapError } from './shared/errors';
import { startServer, startWorker } from './runtime';
import { runtimeEnvironment } from './configs/runtime-environment';

async function main(): Promise<void> {
  let config;
  try {
    if (process.env.NODE_ENV !== 'production') dotenv.config({ quiet: true });
    config = runtimeEnvironment(process.env);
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
    const worker = process.argv[2] === 'worker';
    const runtime = await (worker ? startWorker : startServer)(config, logger);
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
      'Servoryx startup failed',
    );
    process.exitCode = 1;
  }
}
void main();
