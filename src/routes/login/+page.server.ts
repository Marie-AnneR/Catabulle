import { fail, redirect } from '@sveltejs/kit';
import { fieldErrors, loginSchema, type FormErrors } from '#lib/features/auth/schemas.ts';
import { authenticate } from '#lib/server/auth/accounts.ts';
import { safeRedirectTarget } from '#lib/server/auth/redirect.ts';
import { createSession, setSessionCookie } from '#lib/server/auth/session.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(303, safeRedirectTarget(url));
};

export const actions: Actions = {
	default: async ({ request, locals, cookies, url }) => {
		const form = Object.fromEntries(await request.formData());
		const email = typeof form.email === 'string' ? form.email : '';
		const parsed = loginSchema.safeParse(form);
		if (!parsed.success) return fail(400, { email, errors: fieldErrors(parsed.error) });

		const userId = await authenticate(locals.db, parsed.data.email, parsed.data.password);
		if (!userId) {
			const errors: FormErrors = { form: 'Email ou mot de passe incorrect.' };
			return fail(400, { email, errors });
		}

		const { token, expiresAt } = await createSession(locals.db, userId);
		setSessionCookie(cookies, token, expiresAt);
		redirect(303, safeRedirectTarget(url));
	}
};
