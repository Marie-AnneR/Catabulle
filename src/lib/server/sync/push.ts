import { and, eq, inArray } from 'drizzle-orm';
import type { Db } from '../db/index';
import { syncOperations, users } from '../db/schema';
import type { Operation, PushResponse } from '#lib/features/sync/protocol.ts';

interface PushContext {
	coupleId: string;
	userId: string;
}

const NOW_MS = `(unixepoch('subsec') * 1000)`;

/**
 * Réserve le numéro de séquence suivant de l'espace. Les requêtes d'un batch D1 s'exécutent dans
 * une seule transaction : la requête suivante du batch lit ce numéro avec `CURRENT_SEQ`.
 */
const BUMP_SEQ = `UPDATE couples SET last_seq = last_seq + 1 WHERE id = ?1`;
const CURRENT_SEQ = `(SELECT last_seq FROM couples WHERE id = ?1)`;

function todoStatements(d1: D1Database, ctx: PushContext, op: Operation): D1PreparedStatement[] {
	if (op.type === 'delete') {
		return [
			d1.prepare(BUMP_SEQ).bind(ctx.coupleId),
			d1
				.prepare(
					`UPDATE todos SET deleted_at = ${NOW_MS}, updated_at = ${NOW_MS}, seq = ${CURRENT_SEQ}
					WHERE id = ?2 AND couple_id = ?1 AND deleted_at IS NULL`
				)
				.bind(ctx.coupleId, op.entityId)
		];
	}

	const d = op.data;
	return [
		d1.prepare(BUMP_SEQ).bind(ctx.coupleId),
		// Création, ou modification si la tâche existe déjà. La clause WHERE du ON CONFLICT empêche
		// de toucher une tâche d'un autre espace (même identifiant envoyé exprès) ou une tâche
		// supprimée (une modification faite hors ligne ne la fait pas réapparaître).
		d1
			.prepare(
				`INSERT INTO todos (id, couple_id, title, notes, assignee_id, category, due_date, done_at, created_by, seq)
				VALUES (?2, ?1, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ${CURRENT_SEQ})
				ON CONFLICT (id) DO UPDATE SET
					title = excluded.title,
					notes = excluded.notes,
					assignee_id = excluded.assignee_id,
					category = excluded.category,
					due_date = excluded.due_date,
					done_at = excluded.done_at,
					seq = excluded.seq,
					updated_at = ${NOW_MS}
				WHERE todos.couple_id = excluded.couple_id AND todos.deleted_at IS NULL`
			)
			.bind(
				ctx.coupleId,
				op.entityId,
				d.title,
				d.notes,
				d.assigneeId,
				d.category,
				d.dueDate,
				d.doneAt,
				ctx.userId
			)
	];
}

/** Applique les opérations d'un appareil, dans l'ordre, en une seule transaction. */
export async function applyOperations(
	db: Db,
	ctx: PushContext,
	operations: Operation[]
): Promise<PushResponse> {
	const response: PushResponse = { applied: [], duplicates: [], rejected: [] };

	const alreadyApplied = new Set(
		(
			await db
				.select({ id: syncOperations.id })
				.from(syncOperations)
				.where(
					and(
						eq(syncOperations.coupleId, ctx.coupleId),
						inArray(
							syncOperations.id,
							operations.map((op) => op.id)
						)
					)
				)
		).map((row) => row.id)
	);

	const members = new Set(
		(await db.select({ id: users.id }).from(users).where(eq(users.coupleId, ctx.coupleId))).map(
			(row) => row.id
		)
	);

	const d1 = db.$client;
	const statements: D1PreparedStatement[] = [];
	const seen = new Set<string>();

	for (const op of operations) {
		if (alreadyApplied.has(op.id) || seen.has(op.id)) {
			response.duplicates.push(op.id);
			continue;
		}
		seen.add(op.id);

		if (op.type === 'upsert' && op.data.assigneeId && !members.has(op.data.assigneeId)) {
			response.rejected.push({
				id: op.id,
				reason: "La personne assignée n'appartient pas à cet espace."
			});
			continue;
		}

		statements.push(...todoStatements(d1, ctx, op));
		statements.push(
			d1
				.prepare(`INSERT INTO sync_operations (couple_id, id, user_id) VALUES (?1, ?2, ?3)`)
				.bind(ctx.coupleId, op.id, ctx.userId)
		);
		response.applied.push(op.id);
	}

	if (statements.length > 0) await d1.batch(statements);
	return response;
}
