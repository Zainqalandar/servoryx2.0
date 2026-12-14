import mongoose from 'mongoose';
export { localMongoUri } from './environment';

export interface DatabaseStatus {
  connected: boolean;
  transactions: boolean;
}
export interface Database {
  connection?: mongoose.Connection;
  connect(): Promise<void>;
  status(): Promise<DatabaseStatus>;
  disconnect(): Promise<void>;
}
export function databaseStatusFromHello(
  hello: Record<string, unknown>,
): DatabaseStatus {
  const connected = hello.isWritablePrimary === true;
  return {
    connected,
    transactions:
      connected &&
      typeof hello.logicalSessionTimeoutMinutes === 'number' &&
      typeof hello.maxWireVersion === 'number' &&
      hello.maxWireVersion >= 8 &&
      (typeof hello.setName === 'string' || hello.msg === 'isdbgrid'),
  };
}
/** No connection or environment access at import; no indexes/collections created in P03. */
export function createDatabase(uri: string): Database {
  const connection = mongoose.createConnection();
  return {
    connection,
    async connect() {
      await connection.openUri(uri, {
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 5000,
        autoIndex: false,
        autoCreate: false,
      });
    },
    async status() {
      if (connection.readyState !== 1 || !connection.db)
        return { connected: false, transactions: false };
      try {
        const hello = await connection.db
          .admin()
          .command({ hello: 1 }, { signal: AbortSignal.timeout(2000) });
        return databaseStatusFromHello(hello);
      } catch {
        return { connected: false, transactions: false };
      }
    },
    async disconnect() {
      await connection.close();
    },
  };
}
