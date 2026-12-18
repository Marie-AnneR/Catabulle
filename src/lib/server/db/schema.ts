import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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
	/**
	 * Dernier numéro de séquence attribué dans cet espace. Chaque modification d'une donnée
	 * synchronisée l'incrémente et reçoit le nouveau numéro : un appareil demande ensuite
	 * « tout ce qui a changé depuis le n° X ».
	 */
	lastSeq: integer('last_seq').notNull().default(0),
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

/**
 * Tâches partagées. Données synchronisées : identifiant généré par le client (création hors ligne),
 * `seq` attribué par le serveur, suppression logique (`deletedAt`) pour que les autres appareils
 * apprennent qu'une tâche a disparu.
 */
export const todos = sqliteTable(
	'todos',
	{
		id: text('id').primaryKey(),
		coupleId: text('couple_id')
			.notNull()
			.references(() => couples.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		notes: text('notes'),
		/** Personne assignée, ou `null` pour « tous les deux ». */
		assigneeId: text('assignee_id').references(() => users.id, { onDelete: 'set null' }),
		category: text('category'),
		/** Date d'échéance au format `AAAA-MM-JJ`. */
		dueDate: text('due_date'),
		doneAt: integer('done_at', { mode: 'timestamp_ms' }),
		createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
		seq: integer('seq').notNull(),
		deletedAt: integer('deleted_at', { mode: 'timestamp_ms' }),
		...timestamps
	},
	(t) => [index('todos_couple_seq_idx').on(t.coupleId, t.seq)]
);

/** Opérations déjà appliquées : un appareil qui renvoie une opération ne l'applique pas deux fois. */
export const syncOperations = sqliteTable(
	'sync_operations',
	{
		coupleId: text('couple_id')
			.notNull()
			.references(() => couples.id, { onDelete: 'cascade' }),
		id: text('id').notNull(),
		userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
		appliedAt: integer('applied_at', { mode: 'timestamp_ms' })
			.notNull()
			.default(sql`(unixepoch('subsec') * 1000)`)
	},
	(t) => [primaryKey({ columns: [t.coupleId, t.id] })]
);

export type Couple = typeof couples.$inferSelect;
export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Todo = typeof todos.$inferSelect;
