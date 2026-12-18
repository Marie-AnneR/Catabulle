// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { Db } from '#lib/server/db/index.ts';
import type { SessionUser } from '#lib/server/auth/session.ts';

declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			db: Db;
			/** Utilisateur connecté, ou `null`. Renseigné par `hooks.server.ts`. */
			user: SessionUser | null;
		}
		// interface PageData {}
		// interface PageState {}
	}
}

export {};
