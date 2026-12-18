import { expect, test, type APIRequestContext } from '@playwright/test';
import type { OperationInput, PullResponse, PushResponse } from '#lib/features/sync/protocol.ts';
import type { TodoData } from '#lib/features/todos/schema.ts';

const run = Date.now().toString(36);
let counter = 0;

/** Crée un compte (et donc un nouvel espace) et renvoie un client API connecté. */
async function newCouple(playwright: typeof import('@playwright/test').request, baseURL: string) {
	const api = await playwright.newContext({ baseURL, extraHTTPHeaders: { origin: baseURL } });
	const response = await api.post('/signup', {
		form: {
			displayName: 'Test',
			email: `sync-${run}-${++counter}@example.com`,
			password: 'mot-de-passe-de-test',
			inviteCode: ''
		},
		maxRedirects: 0
	});
	expect(response.status()).toBeLessThan(400);
	const me = await api.get('/api/sync/pull');
	expect(me.status()).toBe(200);
	return api;
}

const todo = (overrides: Partial<TodoData> = {}): TodoData => ({
	title: 'Acheter du pain',
	notes: null,
	assigneeId: null,
	category: null,
	dueDate: null,
	doneAt: null,
	...overrides
});

async function push(api: APIRequestContext, operations: OperationInput[]) {
	const response = await api.post('/api/sync/push', { data: { operations } });
	expect(response.status()).toBe(200);
	return (await response.json()) as PushResponse;
}

async function pull(api: APIRequestContext, since = 0, limit?: number) {
	const query = new URLSearchParams({ since: String(since) });
	if (limit) query.set('limit', String(limit));
	const response = await api.get(`/api/sync/pull?${query}`);
	expect(response.status()).toBe(200);
	return (await response.json()) as PullResponse;
}

const upsert = (entityId: string, data: TodoData): OperationInput => ({
	id: crypto.randomUUID(),
	entity: 'todo',
	type: 'upsert',
	entityId,
	data
});

test.describe('synchronisation des tâches', () => {
	let alice: APIRequestContext;
	let bob: APIRequestContext;
	const baseURL = 'http://localhost:4173';

	test.beforeAll(async ({ playwright }) => {
		alice = await newCouple(playwright.request, baseURL);
		bob = await newCouple(playwright.request, baseURL);
	});

	test.afterAll(async () => {
		await alice.dispose();
		await bob.dispose();
	});

	test('création, modification et récupération incrémentale', async () => {
		const id = crypto.randomUUID();
		const create = upsert(id, todo());
		expect(await push(alice, [create])).toEqual({
			applied: [create.id],
			duplicates: [],
			rejected: []
		});

		const first = await pull(alice);
		expect(first.changes.todos).toHaveLength(1);
		expect(first.changes.todos[0]).toMatchObject({ id, title: 'Acheter du pain', deletedAt: null });

		// La même opération renvoyée n'est pas réappliquée.
		expect((await push(alice, [create])).duplicates).toEqual([create.id]);

		await push(alice, [
			upsert(id, todo({ title: 'Acheter du pain complet', doneAt: 1_700_000_000_000 }))
		]);
		const second = await pull(alice, first.cursor);
		expect(second.changes.todos).toHaveLength(1);
		expect(second.changes.todos[0]).toMatchObject({
			title: 'Acheter du pain complet',
			doneAt: 1_700_000_000_000
		});
		expect(second.cursor).toBeGreaterThan(first.cursor);

		expect((await pull(alice, second.cursor)).changes.todos).toHaveLength(0);
	});

	test('une tâche supprimée ne réapparaît pas', async () => {
		const id = crypto.randomUUID();
		await push(alice, [upsert(id, todo({ title: 'À supprimer' }))]);
		const before = await pull(alice);

		await push(alice, [{ id: crypto.randomUUID(), entity: 'todo', type: 'delete', entityId: id }]);
		// Modification faite hors ligne avant d'avoir appris la suppression.
		await push(alice, [upsert(id, todo({ title: 'Modifiée hors ligne' }))]);

		const after = await pull(alice, before.cursor);
		const record = after.changes.todos.find((t) => t.id === id);
		expect(record?.deletedAt).not.toBeNull();
		expect(record?.title).toBe('À supprimer');
	});

	test("un espace ne voit ni ne modifie les tâches d'un autre", async () => {
		const id = crypto.randomUUID();
		await push(alice, [upsert(id, todo({ title: 'Secret d’Alice' }))]);

		expect((await pull(bob)).changes.todos.find((t) => t.id === id)).toBeUndefined();

		// Bob envoie volontairement l'identifiant de la tâche d'Alice.
		await push(bob, [upsert(id, todo({ title: 'Piraté' }))]);
		await push(bob, [{ id: crypto.randomUUID(), entity: 'todo', type: 'delete', entityId: id }]);

		expect((await pull(bob)).changes.todos.find((t) => t.id === id)).toBeUndefined();
		const aliceTodo = (await pull(alice)).changes.todos.find((t) => t.id === id);
		expect(aliceTodo).toMatchObject({ title: 'Secret d’Alice', deletedAt: null });
	});

	test("on ne peut pas assigner une tâche à quelqu'un d'un autre espace", async () => {
		// L'identifiant d'Alice se lit sur une tâche qu'elle crée (champ `createdBy`).
		const own = crypto.randomUUID();
		await push(alice, [upsert(own, todo())]);
		const aliceId = (await pull(alice)).changes.todos.find((t) => t.id === own)?.createdBy;
		expect(aliceId).toBeTruthy();

		const op = upsert(crypto.randomUUID(), todo({ assigneeId: aliceId }));
		const result = await push(bob, [op]);
		expect(result.applied).toEqual([]);
		expect(result.rejected.map((r) => r.id)).toEqual([op.id]);
	});

	test('pagination et requêtes invalides', async () => {
		const start = (await pull(bob)).cursor;
		await push(bob, [
			upsert(crypto.randomUUID(), todo({ title: 'Un' })),
			upsert(crypto.randomUUID(), todo({ title: 'Deux' })),
			upsert(crypto.randomUUID(), todo({ title: 'Trois' }))
		]);
		const page1 = await pull(bob, start, 2);
		expect(page1.changes.todos.map((t) => t.title)).toEqual(['Un', 'Deux']);
		expect(page1.hasMore).toBe(true);
		const page2 = await pull(bob, page1.cursor, 2);
		expect(page2.changes.todos.map((t) => t.title)).toEqual(['Trois']);
		expect(page2.hasMore).toBe(false);

		const invalid = await bob.post('/api/sync/push', {
			data: { operations: [{ id: 'pas-un-uuid', entity: 'todo', type: 'upsert' }] }
		});
		expect(invalid.status()).toBe(400);
	});
});
