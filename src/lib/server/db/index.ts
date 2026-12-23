import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { ensureEnvLoaded } from '../env.js';
import * as schema from './schema';

ensureEnvLoaded();

const connectionString =
	process.env.DATABASE_URL ?? 'postgres://pkl_user:pkl_pass@localhost:5433/pkl_kampus_dev';

const client = postgres(connectionString);
export const db = drizzle(client, { schema });
