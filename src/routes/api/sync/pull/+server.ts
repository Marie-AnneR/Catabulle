import { json } from '@sveltejs/kit';
import { pullQuerySchema } from '#lib/features/sync/protocol.ts';
import { getChanges } from '#lib/server/sync/pull.ts';
import type { RequestHandler } from './$types';

// L'authentification est faite par hooks.server.ts pour tout /api.
export const GET: RequestHandler = async ({ url, locals }) => {
	const parsed = pullQuerySchema.safeParse(Object.fromEntries(url.searchParams));
	if (!parsed.success) {
		return json({ message: 'Paramètres invalides.', issues: parsed.error.issues }, { status: 400 });
	}

	const { since, limit } = parsed.data;
	return json(await getChanges(locals.db, locals.user!.coupleId, since, limit), {
		headers: { 'cache-control': 'no-store' }
	});
};
