import type { Cookies } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Db } from '../db';
import { sessions, users } from '../db/schema';
import { randomBytes, sha256Hex, toBase64Url } from './crypto';

export const SESSION_COOKIE = 'catabulle_session';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Une session dure 30 jours… */
export const SESSION_DURATION_MS = 30 * DAY_MS;
/** …et est prolongée si elle sert alors qu'il lui reste moins de 15 jours. */
const SESSION_RENEW_THRESHOLD_MS = 15 * DAY_MS;

export interface SessionUser {
	id: string;
	coupleId: string;
	email: string;
	displayName: string;
}

export async function createSession(db: Db, userId: string, now = Date.now()) {
	const token = toBase64Url(randomBytes(32));
	const expiresAt = new Date(now + SESSION_DURATION_MS);
	await db.insert(sessions).values({ id: await sha256Hex(token), userId, expiresAt });
	return { token, expiresAt };
}

/**
 * Retrouve l'utilisateur associé au jeton. Supprime la session si elle a expiré,
 * et la prolonge si elle approche de l'expiration (`renewedExpiresAt` est alors renseigné).
 */
export async function validateSession(db: Db, token: string, now = Date.now()) {
	const sessionId = await sha256Hex(token);
	const [row] = await db
		.select({
			expiresAt: sessions.expiresAt,
			user: {
				id: users.id,
				coupleId: users.coupleId,
				email: users.email,
				displayName: users.displayName
			}
		})
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(eq(sessions.id, sessionId));

	if (!row) return null;

	if (row.expiresAt.getTime() <= now) {
		await db.delete(sessions).where(eq(sessions.id, sessionId));
		return null;
	}

	let renewedExpiresAt: Date | undefined;
	if (row.expiresAt.getTime() - now < SESSION_RENEW_THRESHOLD_MS) {
		renewedExpiresAt = new Date(now + SESSION_DURATION_MS);
		await db
			.update(sessions)
			.set({ expiresAt: renewedExpiresAt })
			.where(eq(sessions.id, sessionId));
	}

	return { user: row.user satisfies SessionUser, renewedExpiresAt };
}

export async function invalidateSession(db: Db, token: string) {
	await db.delete(sessions).where(eq(sessions.id, await sha256Hex(token)));
}

export function setSessionCookie(cookies: Cookies, token: string, expiresAt: Date) {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		// `secure` est automatiquement levé par SvelteKit sur http://localhost en dev.
		secure: true,
		sameSite: 'lax',
		expires: expiresAt
	});
}

export function deleteSessionCookie(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}
