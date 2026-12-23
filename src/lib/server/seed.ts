import { hash } from '@node-rs/argon2';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { eq } from 'drizzle-orm';
import { users } from './db/schema.ts';

const databaseUrl = process.env.DATABASE_URL;
const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SEED_ADMIN_PASSWORD;

if (!databaseUrl || !email || !password) {
	console.error('DATABASE_URL, SEED_ADMIN_EMAIL, dan SEED_ADMIN_PASSWORD wajib diisi di .env');
	process.exit(1);
}

const client = postgres(databaseUrl);
const db = drizzle(client);

const passwordHash = await hash(password, {
	memoryCost: 19456,
	timeCost: 2,
	outputLen: 32,
	parallelism: 1
});

const [existing] = await db.select().from(users).where(eq(users.email, email));

if (existing) {
	await db
		.update(users)
		.set({ passwordHash, role: 'ADMIN', isActive: true, mustChangePassword: false })
		.where(eq(users.id, existing.id));
	console.log(`Admin diperbarui: ${email}`);
} else {
	await db.insert(users).values({
		email,
		passwordHash,
		nama: 'Admin PKL',
		role: 'ADMIN',
		isActive: true,
		mustChangePassword: false
	});
	console.log(`Admin dibuat: ${email}`);
}

await client.end();
