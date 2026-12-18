import { redirect } from '@sveltejs/kit';
import {
	SESSION_COOKIE,
	deleteSessionCookie,
	invalidateSession
} from '#lib/server/auth/session.ts';
import type { Actions, PageServerLoad } from './$types';

// La déconnexion passe uniquement par POST (formulaire), jamais par un simple lien.
export const load: PageServerLoad = () => redirect(303, '/');

export const actions: Actions = {
	default: async ({ locals, cookies }) => {
		const token = cookies.get(SESSION_COOKIE);
		if (token) await invalidateSession(locals.db, token);
		deleteSessionCookie(cookies);
		redirect(303, '/login');
	}
};
