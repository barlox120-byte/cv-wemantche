import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const pgHost = process.env.PGHOST?.trim();
const pgPort = Number(process.env.PGPORT || 5432);
const pgDatabase = process.env.PGDATABASE?.trim();
const pgUser = process.env.PGUSER?.trim();
const pgPassword = process.env.PGPASSWORD;
const pgSslRaw = (process.env.PGSSL || '').trim().toLowerCase();
const databaseUrl = process.env.DATABASE_URL?.trim();

const ssl: boolean | 'require' | { rejectUnauthorized: boolean } =
  pgSslRaw === 'true' || pgSslRaw === '1' || pgSslRaw === 'require'
    ? 'require'
    : pgSslRaw === 'no-verify'
      ? { rejectUnauthorized: false }
      : false;

const dbCredentials =
  pgHost && pgDatabase && pgUser && pgPassword
    ? {
        host: pgHost,
        port: Number.isFinite(pgPort) && pgPort > 0 ? pgPort : 5432,
        database: pgDatabase,
        user: pgUser,
        password: pgPassword,
        ssl,
      }
    : databaseUrl
      ? { url: databaseUrl }
      : null;

if (!dbCredentials) {
  throw new Error(
    'Configure PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD (or DATABASE_URL) before running Drizzle Kit.'
  );
}

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials,
  verbose: true,
  strict: true,
});
