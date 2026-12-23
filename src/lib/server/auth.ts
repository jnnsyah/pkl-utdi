import { randomBytes, createHash } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import { Google } from 'arctic';
import { eq } from 'drizzle-orm';
import type { Cookies } from '@sveltejs/kit';
import { db } from './db/index.js';
import { ensureEnvLoaded, isHttpsApp } from './env.js';
import { users, sessions, auditLogs } from './db/schema.js';

export type UserRole = 'ADMIN' | 'MENTOR' | 'SISWA';

const SESSION_COOKIE_NAME = 'pkl_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export async function hashPassword(password: string): Promise<string> {
	return hash(password, {
		memoryCost: 19456,
		timeCost: 2,
		outputLen: 32,
		parallelism: 1
	});
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
	try {
		return await verify(passwordHash, password);
	} catch {
		return false;
	}
}

export function generateSessionToken(): string {
	return randomBytes(32).toString('hex');
}

function hashSessionToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export async function createSession(userId: string) {
	const token = generateSessionToken();
	const sessionId = hashSessionToken(token);
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

	await db.insert(sessions).values({
		id: sessionId,
		userId,
		expiresAt
	});

	return { token, sessionId, expiresAt };
}

export async function validateSessionToken(token: string) {
	const sessionId = hashSessionToken(token);

	const [row] = await db
		.select({
			session: sessions,
			user: {
				id: users.id,
				email: users.email,
				nama: users.nama,
				role: users.role,
				nim: users.nim,
				isActive: users.isActive,
				mustChangePassword: users.mustChangePassword
			}
		})
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(eq(sessions.id, sessionId));

	if (!row) {
		return { session: null, user: null };
	}

	if (Date.now() >= row.session.expiresAt.getTime() || !row.user.isActive) {
		await db.delete(sessions).where(eq(sessions.id, sessionId));
		return { session: null, user: null };
	}

	return {
		session: { id: row.session.id, expiresAt: row.session.expiresAt },
		user: {
			id: row.user.id,
			email: row.user.email,
			nama: row.user.nama,
			role: row.user.role,
			nim: row.user.nim,
			mustChangePassword: row.user.mustChangePassword
		}
	};
}

export async function invalidateSession(sessionId: string) {
	await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export function setSessionCookie(cookies: Cookies, token: string, expiresAt: Date) {
	cookies.set(SESSION_COOKIE_NAME, token, {
		httpOnly: true,
		sameSite: 'lax',
		secure: isHttpsApp(),
		path: '/',
		expires: expiresAt
	});
}

export function deleteSessionCookie(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}

export function getGoogleOAuthClient(): Google | null {
	ensureEnvLoaded();

	const clientId = process.env.GOOGLE_CLIENT_ID;
	const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
	const redirectUri = process.env.GOOGLE_REDIRECT_URI;

	if (!clientId || !clientSecret || !redirectUri) {
		return null;
	}

	return new Google(clientId, clientSecret, redirectUri);
}

export async function logAudit(
	actorId: string | null,
	action: string,
	targetEntity: string,
	targetId: string | null = null,
	metadata: Record<string, unknown> = {}
) {
	await db.insert(auditLogs).values({
		actorId,
		action,
		targetEntity,
		targetId,
		metadata
	});
}
