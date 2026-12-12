import { MongoBinary } from 'mongodb-memory-server';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { developmentMongoVersion } from '../src/configs/development-database';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** Optional rootless OpenSSL 3 extraction on hosts shipping only libssl.so.4.
 * Applies only to mongod children, never the user's shell or system libraries. */
export function mongoSpawnEnvironment(): NodeJS.ProcessEnv {
  const libraries = join(
    homedir(),
    '.local',
    'share',
    'servoryx',
    'mongo-libs',
    'usr',
    'lib',
    'x86_64-linux-gnu',
  );
  if (
    process.platform !== 'linux' ||
    process.arch !== 'x64' ||
    !existsSync(join(libraries, 'libssl.so.3'))
  )
    return { ...process.env };
  return {
    ...process.env,
    LD_LIBRARY_PATH: [libraries, process.env.LD_LIBRARY_PATH]
      .filter(Boolean)
      .join(':'),
  };
}

/** Fail before touching a persistent data directory if the selected executable
 * cannot run or differs from the explicitly recorded storage/binary version. */
export async function resolveMongoBinary(): Promise<string> {
  const binary = await MongoBinary.getPath({
    version: developmentMongoVersion,
  });
  const result = await promisify(execFile)(binary, ['--version'], {
    env: mongoSpawnEnvironment(),
    timeout: 5000,
  });
  if (
    !result.stdout
      .split(/\r?\n/)
      .includes(`db version v${developmentMongoVersion}`)
  )
    throw new Error('Unexpected MongoDB binary version.');
  return binary;
}
