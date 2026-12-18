import { getCouple } from '#lib/server/auth/accounts.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, parent }) => {
	const { user } = await parent();
	return { couple: await getCouple(locals.db, user.coupleId) };
};
