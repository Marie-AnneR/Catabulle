import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalDb } from './db';
import { SyncEngine, type Timers } from './sync';
import type { Operation, PullResponse, PushResponse } from '#lib/features/sync/protocol.ts';
import type { TodoData, TodoRecord } from '#lib/features/todos/schema.ts';

const USER = '00000000-0000-4000-8000-000000000001';
const PARTNER = '00000000-0000-4000-8000-000000000002';
const STRANGER = '00000000-0000-4000-8000-0000000000ff';

const urlOf = (input: RequestInfo | URL) =>
	typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;

const operationsOf = (init?: RequestInit) =>
	(JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as { operations: Operation[] })
		.operations;

/** Faux serveur en mémoire, qui suit le même protocole que /api/sync. */
class FakeServer {
	seq = 0;
	todos = new Map<string, TodoRecord>();
	applied = new Set<string>();
	pushes: Operation[][] = [];
	mode: 'ok' | 'offline' | 'error' | 'unauthenticated' = 'ok';

	fetch = vi.fn((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
		if (this.mode === 'offline') return Promise.reject(new TypeError('Failed to fetch'));
		return Promise.resolve(this.respond(input, init));
	});

	private respond(input: RequestInfo | URL, init?: RequestInit): Response {
		if (this.mode === 'error') return new Response('{}', { status: 500 });
		if (this.mode === 'unauthenticated') return new Response('{}', { status: 401 });

		const url = new URL(urlOf(input), 'http://localhost');
		if (url.pathname === '/api/sync/push') return Response.json(this.push(operationsOf(init)));
		const since = Number(url.searchParams.get('since'));
		const limit = Number(url.searchParams.get('limit') ?? 2);
		return Response.json(this.pull(since, limit));
	}

	push(operations: Operation[]): PushResponse {
		this.pushes.push(operations);
		const result: PushResponse = { applied: [], duplicates: [], rejected: [] };
		for (const op of operations) {
			if (this.applied.has(op.id)) {
				result.duplicates.push(op.id);
				continue;
			}
			if (op.type === 'upsert' && op.data.assigneeId === STRANGER) {
				result.rejected.push({ id: op.id, reason: 'hors espace' });
				continue;
			}
			this.applied.add(op.id);
			result.applied.push(op.id);
			this.write(op);
		}
		return result;
	}

	/** Écriture directe, comme si elle venait de l'autre appareil. */
	write(op: Operation, author = USER) {
		const existing = this.todos.get(op.entityId);
		if (existing?.deletedAt) return;
		const seq = ++this.seq;
		if (op.type === 'delete') {
			if (existing) this.todos.set(op.entityId, { ...existing, deletedAt: 1, seq });
			return;
		}
		this.todos.set(op.entityId, {
			...op.data,
			id: op.entityId,
			createdBy: existing?.createdBy ?? author,
			seq,
			deletedAt: null,
			createdAt: existing?.createdAt ?? 1,
			updatedAt: 1
		});
	}

	/** Pages de 2 par défaut, pour exercer la pagination. */
	pull(since: number, limit: number): PullResponse {
		const changes = [...this.todos.values()]
			.filter((t) => t.seq > since)
			.sort((a, b) => a.seq - b.seq);
		const page = changes.slice(0, limit);
		return {
			changes: { todos: page },
			cursor: page.at(-1)?.seq ?? since,
			hasMore: changes.length > limit
		};
	}
}

const data = (overrides: Partial<TodoData> = {}): TodoData => ({
	title: 'Acheter du pain',
	notes: null,
	assigneeId: null,
	category: null,
	dueDate: null,
	doneAt: null,
	...overrides
});

const upsert = (entityId: string, d: TodoData): Operation => ({
	id: crypto.randomUUID(),
	entity: 'todo',
	type: 'upsert',
	entityId,
	data: d
});

const remove = (entityId: string): Operation => ({
	id: crypto.randomUUID(),
	entity: 'todo',
	type: 'delete',
	entityId
});

/** Planificateur manuel : le test décide quand la minuterie en attente se déclenche. */
class ManualTimers implements Timers {
	pending: { callback: () => void; delayMs: number } | null = null;

	set(callback: () => void, delayMs: number) {
		this.pending = { callback, delayMs };
		return this.pending;
	}

	clear(handle: unknown) {
		if (this.pending === handle) this.pending = null;
	}

	/** Délai de la minuterie en attente, ou `null` s'il n'y en a pas. */
	get nextDelay() {
		return this.pending?.delayMs ?? null;
	}

	/** Déclenche la minuterie en attente et attend la fin de la synchronisation lancée. */
	async fire(engine: SyncEngine) {
		const pending = this.pending;
		if (!pending) throw new Error('Aucune minuterie en attente');
		this.pending = null;
		pending.callback();
		await engine.whenIdle();
	}
}

let server: FakeServer;
let db: LocalDb;
let engine: SyncEngine;

beforeEach(() => {
	server = new FakeServer();
	db = new LocalDb(`test-${crypto.randomUUID()}`);
	engine = new SyncEngine({ db, userId: USER, fetch: server.fetch, now: () => 1_000 });
});

afterEach(async () => {
	engine.stop();
	await engine.whenIdle();
	db.close();
	await db.delete();
});

describe('SyncEngine', () => {
	it("applique une modification localement et la met en file d'attente", async () => {
		const id = crypto.randomUUID();
		await engine.mutate([upsert(id, data())]);

		expect(await db.todos.get(id)).toMatchObject({
			title: 'Acheter du pain',
			seq: null,
			createdBy: USER
		});
		expect(await db.outbox.count()).toBe(1);
		expect(engine.getState().pending).toBe(1);
		expect(server.fetch).not.toHaveBeenCalled();
	});

	it('envoie la file, vide la file et récupère la version du serveur', async () => {
		const id = crypto.randomUUID();
		await engine.mutate([upsert(id, data())]);
		await engine.sync();

		expect(server.todos.get(id)?.title).toBe('Acheter du pain');
		expect(await db.outbox.count()).toBe(0);
		expect(await db.todos.get(id)).toMatchObject({ seq: 1 });
		expect(engine.getState()).toMatchObject({ status: 'idle', pending: 0, lastSyncedAt: 1_000 });
	});

	it("récupère les changements de l'autre appareil, page par page, et retient le curseur", async () => {
		for (const title of ['Un', 'Deux', 'Trois']) {
			server.write(upsert(crypto.randomUUID(), data({ title })), PARTNER);
		}
		await engine.sync();
		expect((await db.todos.toArray()).map((t) => t.title).sort()).toEqual(['Deux', 'Trois', 'Un']);
		expect(await db.getMeta('cursor', 0)).toBe(3);

		server.fetch.mockClear();
		await engine.sync();
		expect(server.fetch).toHaveBeenCalledWith('/api/sync/pull?since=3', expect.anything());
	});

	it("applique les suppressions faites sur l'autre appareil", async () => {
		const id = crypto.randomUUID();
		server.write(upsert(id, data()), PARTNER);
		await engine.sync();
		expect(await db.todos.get(id)).toBeDefined();

		server.write(remove(id), PARTNER);
		await engine.sync();
		expect(await db.todos.get(id)).toBeUndefined();
	});

	it("n'écrase pas une modification locale qui n'a pas encore pu être envoyée", async () => {
		const id = crypto.randomUUID();
		server.write(upsert(id, data({ title: 'Version serveur' })), PARTNER);
		await engine.mutate([upsert(id, data({ title: 'Version locale' }))]);

		// L'envoi n'aboutit pas pour cette opération, mais la récupération a bien lieu ensuite.
		vi.spyOn(server, 'push').mockReturnValueOnce({ applied: [], duplicates: [], rejected: [] });
		await engine.sync();
		expect(server.fetch).toHaveBeenCalledWith('/api/sync/pull?since=0', expect.anything());
		expect(await db.outbox.count()).toBe(1);
		expect((await db.todos.get(id))?.title).toBe('Version locale');

		// Au passage suivant, la modification locale part et devient la version du serveur.
		await engine.sync();
		expect(server.todos.get(id)?.title).toBe('Version locale');
		expect((await db.todos.get(id))?.title).toBe('Version locale');
		expect(await db.outbox.count()).toBe(0);
	});

	it('garde la file hors ligne et la renvoie au retour du réseau, sans doublon', async () => {
		const timers = new ManualTimers();
		engine = new SyncEngine({
			db,
			userId: USER,
			fetch: server.fetch,
			timers,
			retryDelaysMs: [1_000]
		});
		engine.start();
		server.mode = 'offline';

		const id = crypto.randomUUID();
		await engine.mutate([upsert(id, data())]);
		expect(timers.nextDelay).toBe(300); // envoi regroupé après une modification
		await timers.fire(engine);
		expect(engine.getState()).toMatchObject({ status: 'offline', pending: 1 });
		expect(timers.nextDelay).toBe(1_000);

		server.mode = 'ok';
		await timers.fire(engine);
		expect(engine.getState()).toMatchObject({ status: 'idle', pending: 0 });
		expect(server.todos.size).toBe(1);
		expect(server.applied.size).toBe(1);
		expect(timers.nextDelay).toBe(15_000); // retour au polling normal
	});

	it("une opération renvoyée après une réponse perdue n'est appliquée qu'une fois", async () => {
		const id = crypto.randomUUID();
		await engine.mutate([upsert(id, data())]);

		// Le serveur applique l'opération mais la réponse se perd en route.
		server.fetch.mockImplementationOnce((_input, init) => {
			server.push(operationsOf(init));
			return Promise.reject(new TypeError('Failed to fetch'));
		});
		await engine.sync();
		expect(await db.outbox.count()).toBe(1);

		await engine.sync();
		expect(await db.outbox.count()).toBe(0);
		expect(server.pushes.at(-1)?.map((op) => op.id)).toEqual([...server.applied]);
		expect(server.seq).toBe(1);
	});

	it('retire une tâche refusée par le serveur', async () => {
		const id = crypto.randomUUID();
		await engine.mutate([upsert(id, data({ assigneeId: STRANGER }))]);
		await engine.sync();

		expect(await db.outbox.count()).toBe(0);
		expect(await db.todos.get(id)).toBeUndefined();
	});

	it("s'arrête si la session a expiré, sans perdre la file", async () => {
		const timers = new ManualTimers();
		engine = new SyncEngine({ db, userId: USER, fetch: server.fetch, timers });
		engine.start();
		server.mode = 'unauthenticated';
		await engine.mutate([upsert(crypto.randomUUID(), data())]);
		await timers.fire(engine);

		expect(engine.getState()).toMatchObject({ status: 'unauthenticated', pending: 1 });
		expect(timers.nextDelay).toBeNull(); // plus aucune tentative programmée
	});

	it('réessaie avec des délais croissants après une erreur serveur', async () => {
		const timers = new ManualTimers();
		engine = new SyncEngine({
			db,
			userId: USER,
			fetch: server.fetch,
			timers,
			retryDelaysMs: [1_000, 5_000]
		});
		server.mode = 'error';
		engine.start();

		const delays: (number | null)[] = [];
		for (let i = 0; i < 3; i++) {
			await timers.fire(engine);
			expect(engine.getState().status).toBe('error');
			delays.push(timers.nextDelay);
		}
		expect(delays).toEqual([1_000, 5_000, 5_000]);
		expect(server.fetch).toHaveBeenCalledTimes(3);

		server.mode = 'ok';
		await timers.fire(engine);
		expect(engine.getState().status).toBe('idle');
		expect(timers.nextDelay).toBe(15_000);
	});

	it('envoie une longue file par lots de 100', async () => {
		await engine.mutate(Array.from({ length: 150 }, () => upsert(crypto.randomUUID(), data())));
		await engine.sync();

		expect(server.pushes.map((ops) => ops.length)).toEqual([100, 50]);
		expect(await db.outbox.count()).toBe(0);
	});
});
