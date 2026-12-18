import { and, asc, eq, gt } from 'drizzle-orm';
import type { Db } from '../db/index';
import { todos } from '../db/schema';
import type { PullResponse } from '#lib/features/sync/protocol.ts';
import type { TodoRecord } from '#lib/features/todos/schema.ts';

/** Tout ce qui a changé dans l'espace depuis le numéro `since`, suppressions comprises. */
export async function getChanges(
	db: Db,
	coupleId: string,
	since: number,
	limit: number
): Promise<PullResponse> {
	// Une ligne de plus que demandé, pour savoir s'il en reste.
	const rows = await db
		.select()
		.from(todos)
		.where(and(eq(todos.coupleId, coupleId), gt(todos.seq, since)))
		.orderBy(asc(todos.seq))
		.limit(limit + 1);

	const hasMore = rows.length > limit;
	const page = rows.slice(0, limit);

	const records: TodoRecord[] = page.map((row) => ({
		id: row.id,
		title: row.title,
		notes: row.notes,
		assigneeId: row.assigneeId,
		category: row.category,
		dueDate: row.dueDate,
		doneAt: row.doneAt?.getTime() ?? null,
		createdBy: row.createdBy,
		seq: row.seq,
		deletedAt: row.deletedAt?.getTime() ?? null,
		createdAt: row.createdAt.getTime(),
		updatedAt: row.updatedAt.getTime()
	}));

	return {
		changes: { todos: records },
		cursor: page.at(-1)?.seq ?? since,
		hasMore
	};
}
