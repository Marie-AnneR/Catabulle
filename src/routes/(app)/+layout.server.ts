import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

// Toutes les pages du groupe (app) exigent d'être connecté.
export const load: LayoutServerLoad = ({ locals, url }) => {
	if (!locals.user) {
		const target = url.pathname === '/' ? '' : `?redirectTo=${encodeURIComponent(url.pathname)}`;
		redirect(303, `/login${target}`);
	}
	return { user: locals.user };
};
