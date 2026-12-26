import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

export type WemantcheDatabase = NodePgDatabase<typeof schema>;

declare global {
  var _wemantchePgPool: Pool | undefined;
  var _wemantcheDrizzleDb: WemantcheDatabase | undefined;
}

function parseSslOption(rawSsl?: string, url?: string): PoolConfig['ssl'] {
  const normalized = (rawSsl || '').trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'require' || normalized === 'verify-full') {
    return { rejectUnauthorized: true };
  }
  if (normalized === 'no-verify' || normalized === 'allow' || normalized === 'prefer') {
    return { rejectUnauthorized: false };
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'disable') {
    return false;
  }
  if (url?.includes('sslmode=require')) {
    return { rejectUnauthorized: true };
  }
  return false;
}

export function isDatabaseConfigured(): boolean {
  const hasDiscrete = Boolean(
    process.env.PGHOST?.trim() &&
      process.env.PGDATABASE?.trim() &&
      process.env.PGUSER?.trim() &&
      process.env.PGPASSWORD !== undefined &&
      process.env.PGPASSWORD !== ''
  );
  const url = process.env.DATABASE_URL?.trim();
  const hasUrl = Boolean(url && !url.includes('MY_POSTGRES'));
  return hasDiscrete || hasUrl;
}

function buildPoolConfig(): PoolConfig | null {
  const rawHost = process.env.PGHOST?.trim();
  const host = rawHost && rawHost.toLowerCase() === 'localhost' ? '127.0.0.1' : rawHost;
  const database = process.env.PGDATABASE?.trim();
  const user = process.env.PGUSER?.trim();
  const password = process.env.PGPASSWORD;

  if (host && database && user && password !== undefined && password !== '') {
    const parsedPort = Number(process.env.PGPORT || 5432);
    return {
      host,
      port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 5432,
      database,
      user,
      password,
      ssl: parseSslOption(process.env.PGSSL ?? process.env.DATABASE_SSL),
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    };
  }

  const connectionString = process.env.DATABASE_URL?.trim();
  if (connectionString && !connectionString.includes('MY_POSTGRES')) {
    return {
      connectionString,
      ssl: parseSslOption(process.env.PGSSL ?? process.env.DATABASE_SSL, connectionString),
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    };
  }

  return null;
}

export function getPool(): Pool | null {
  const config = buildPoolConfig();
  if (!config) {
    return null;
  }

  if (!global._wemantchePgPool) {
    global._wemantchePgPool = new Pool(config);

    global._wemantchePgPool.on('error', (err) => {
      console.error('Unexpected PostgreSQL pool error:', err);
    });
  }

  return global._wemantchePgPool;
}

export function getDb(): WemantcheDatabase | null {
  const pool = getPool();
  if (!pool) return null;

  if (!global._wemantcheDrizzleDb) {
    global._wemantcheDrizzleDb = drizzle(pool, { schema });
  }

  return global._wemantcheDrizzleDb;
}

export async function closePool(): Promise<void> {
  if (global._wemantchePgPool) {
    await global._wemantchePgPool.end();
    global._wemantchePgPool = undefined;
    global._wemantcheDrizzleDb = undefined;
  }
}
