import { fail, redirect } from '@sveltejs/kit';
import { fieldErrors, signupSchema, type FormErrors } from '#lib/features/auth/schemas.ts';
import { signup } from '#lib/server/auth/accounts.ts';
import { createSession, setSessionCookie } from '#lib/server/auth/session.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(303, '/');
	// Lien d'invitation : /signup?code=XXXX-XXXX
	return { inviteCode: url.searchParams.get('code') ?? '' };
};

export const actions: Actions = {
	default: async ({ request, locals, cookies }) => {
		const form = Object.fromEntries(await request.formData());
		const values = {
			displayName: typeof form.displayName === 'string' ? form.displayName : '',
			email: typeof form.email === 'string' ? form.email : '',
			inviteCode: typeof form.inviteCode === 'string' ? form.inviteCode : ''
		};

		const parsed = signupSchema.safeParse(form);
		if (!parsed.success) return fail(400, { values, errors: fieldErrors(parsed.error) });

		const result = await signup(locals.db, parsed.data);
		if (!result.ok) {
			const errors: FormErrors =
				result.reason === 'email_taken'
					? { email: 'Un compte existe déjà avec cet email.' }
					: { inviteCode: "Ce code d'invitation n'est pas valide ou a déjà été utilisé." };
			return fail(400, { values, errors });
		}

		const { token, expiresAt } = await createSession(locals.db, result.userId);
		setSessionCookie(cookies, token, expiresAt);
		redirect(303, '/');
	}
};
