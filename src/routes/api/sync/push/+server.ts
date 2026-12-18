import { json } from '@sveltejs/kit';
import { pushRequestSchema } from '#lib/features/sync/protocol.ts';
import { applyOperations } from '#lib/server/sync/push.ts';
import type { RequestHandler } from './$types';

// L'authentification et la vérification d'origine sont faites par hooks.server.ts pour tout /api.
export const POST: RequestHandler = async ({ request, locals }) => {
	const user = locals.user!;
	const body: unknown = await request.json().catch(() => null);
	const parsed = pushRequestSchema.safeParse(body);
	if (!parsed.success) {
		return json({ message: 'Requête invalide.', issues: parsed.error.issues }, { status: 400 });
	}

	const result = await applyOperations(
		locals.db,
		{ coupleId: user.coupleId, userId: user.id },
		parsed.data.operations
	);
	return json(result);
};
