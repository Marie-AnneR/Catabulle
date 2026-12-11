import { defineConfig } from 'drizzle-kit';

// `db:generate` n'a besoin d'aucun identifiant : il compare le schéma aux migrations existantes.
// Les commandes qui parlent à la base distante (`db:push`, `db:studio`) lisent leurs identifiants dans
// `.env.drizzle` (voir `.env.drizzle.example`). Pas dans `.env` : wrangler le charge comme variables du
// worker, ce qui exposerait le token D1 au code de l'app en dev.
try {
	process.loadEnvFile('.env.drizzle');
} catch {
	// Fichier absent : seules les commandes sans base distante fonctionneront.
}

const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_DATABASE_ID, CLOUDFLARE_D1_TOKEN } = process.env;

export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle/migrations',
	dialect: 'sqlite',
	...(CLOUDFLARE_ACCOUNT_ID && CLOUDFLARE_DATABASE_ID && CLOUDFLARE_D1_TOKEN
		? {
				driver: 'd1-http',
				dbCredentials: {
					accountId: CLOUDFLARE_ACCOUNT_ID,
					databaseId: CLOUDFLARE_DATABASE_ID,
					token: CLOUDFLARE_D1_TOKEN
				}
			}
		: {}),
	verbose: true,
	strict: true
});
