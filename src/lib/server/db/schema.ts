import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const timestamps = {
	createdAt: integer('created_at', { mode: 'timestamp_ms' })
		.notNull()
		.default(sql`(unixepoch('subsec') * 1000)`),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
		.notNull()
		.default(sql`(unixepoch('subsec') * 1000)`)
};

/** Espace privé partagé par (au plus) deux utilisateurs. */
export const couples = sqliteTable('couples', {
	id: text('id').primaryKey(),
	/** Code à transmettre au/à la partenaire. Effacé dès que l'espace compte deux membres. */
	inviteCode: text('invite_code').unique(),
	...timestamps
});

export const users = sqliteTable(
	'users',
	{
		id: text('id').primaryKey(),
		coupleId: text('couple_id')
			.notNull()
			.references(() => couples.id, { onDelete: 'cascade' }),
		/** Toujours stocké en minuscules. */
		email: text('email').notNull().unique(),
		displayName: text('display_name').notNull(),
		/** Format : `pbkdf2-sha256$<itérations>$<sel base64>$<hash base64>`. */
		passwordHash: text('password_hash').notNull(),
		...timestamps
	},
	(t) => [index('users_couple_id_idx').on(t.coupleId)]
);

export const sessions = sqliteTable(
	'sessions',
	{
		/** SHA-256 (hex) du jeton stocké dans le cookie : le jeton lui-même n'est jamais en base. */
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
		createdAt: timestamps.createdAt
	},
	(t) => [index('sessions_user_id_idx').on(t.userId)]
);

export type Couple = typeof couples.$inferSelect;
export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
