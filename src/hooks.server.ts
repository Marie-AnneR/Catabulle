import { json } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import {
	SESSION_COOKIE,
	deleteSessionCookie,
	setSessionCookie,
	validateSession
} from '#lib/server/auth/session.ts';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const handle: Handle = async ({ event, resolve }) => {
	const db = getDb(env.DB);
	event.locals.db = db;
	event.locals.user = null;

	const token = event.cookies.get(SESSION_COOKIE);
	if (token) {
		const result = await validateSession(db, token);
		if (result) {
			event.locals.user = result.user;
			if (result.renewedExpiresAt) setSessionCookie(event.cookies, token, result.renewedExpiresAt);
		} else {
			deleteSessionCookie(event.cookies);
		}
	}

	const { pathname } = event.url;
	if (pathname.startsWith('/api/')) {
		// SvelteKit ne vérifie l'origine que pour les envois de formulaires : on l'impose aussi
		// aux appels JSON qui modifient des données (protection CSRF).
		if (
			!SAFE_METHODS.has(event.request.method) &&
			event.request.headers.get('origin') !== event.url.origin
		) {
			return json({ message: 'Origine non autorisée.' }, { status: 403 });
		}
		if (!event.locals.user && !pathname.startsWith('/api/auth/')) {
			return json({ message: 'Non authentifié.' }, { status: 401 });
		}
	}

	const response = await resolve(event);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'same-origin');
	return response;
};
