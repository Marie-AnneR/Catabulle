// Moteur de synchronisation : garde la base locale (db.ts) et le serveur d'accord.
//
// 1. Une modification est appliquée tout de suite dans la base locale (l'interface la voit
//    immédiatement, même hors ligne) et ajoutée à la file d'attente `outbox`.
// 2. Une synchronisation envoie d'abord la file (push), puis récupère ce qui a changé sur le
//    serveur depuis le dernier passage (pull).
// 3. Elle se déclenche après chaque modification, au retour du réseau, quand l'application
//    revient au premier plan, et régulièrement (polling). En cas d'échec, elle réessaie avec
//    des délais croissants.
import type { LocalDb, LocalTodo } from './db';
import {
	MAX_OPERATIONS_PER_PUSH,
	type Operation,
	type PullResponse,
	type PushResponse
} from '#lib/features/sync/protocol.ts';
import type { TodoRecord } from '#lib/features/todos/schema.ts';

export type SyncStatus =
	/** À jour, ou en attente du prochain passage. */
	| 'idle'
	| 'syncing'
	/** Pas de réseau : les modifications restent en attente. */
	| 'offline'
	/** Le serveur a répondu par une erreur : nouvel essai prévu. */
	| 'error'
	/** Session expirée : il faut se reconnecter. La file est conservée. */
	| 'unauthenticated';

export interface SyncState {
	status: SyncStatus;
	/** Nombre d'opérations pas encore confirmées par le serveur. */
	pending: number;
	lastSyncedAt: number | null;
}

export interface SyncEngineOptions {
	db: LocalDb;
	userId: string;
	fetch?: typeof fetch;
	now?: () => number;
	/** Intervalle du polling quand tout va bien. */
	pollIntervalMs?: number;
	/** Délais entre deux essais après un échec (le dernier est répété). */
	retryDelaysMs?: number[];
	/** Délai entre une modification et l'envoi (regroupe les modifications rapprochées). */
	debounceMs?: number;
	/** Planificateur (remplacé dans les tests pour contrôler le temps). */
	timers?: Timers;
}

export interface Timers {
	set(callback: () => void, delayMs: number): unknown;
	clear(handle: unknown): void;
}

const browserTimers: Timers = {
	set: (callback, delayMs) => setTimeout(callback, delayMs),
	clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>)
};

const CURSOR_KEY = 'cursor';
const FULL_RESYNC_KEY = 'fullResyncNeeded';

class HttpError extends Error {
	constructor(readonly status: number) {
		super(`HTTP ${status}`);
	}
}

export class SyncEngine {
	readonly db: LocalDb;
	private readonly userId: string;
	private readonly fetch: typeof fetch;
	private readonly now: () => number;
	private readonly pollIntervalMs: number;
	private readonly retryDelaysMs: number[];
	private readonly debounceMs: number;
	private readonly timers: Timers;

	private state: SyncState = { status: 'idle', pending: 0, lastSyncedAt: null };
	private listeners = new Set<(state: SyncState) => void>();
	private running: Promise<void> | null = null;
	private rerun = false;
	private failures = 0;
	private timer: unknown = null;
	private started = false;
	private cleanup: (() => void)[] = [];

	constructor(options: SyncEngineOptions) {
		this.db = options.db;
		this.userId = options.userId;
		this.fetch = options.fetch ?? ((...args) => globalThis.fetch(...args));
		this.now = options.now ?? Date.now;
		this.pollIntervalMs = options.pollIntervalMs ?? 15_000;
		this.retryDelaysMs = options.retryDelaysMs ?? [2_000, 5_000, 15_000, 30_000, 60_000];
		this.debounceMs = options.debounceMs ?? 300;
		this.timers = options.timers ?? browserTimers;
	}

	// --- État ---------------------------------------------------------------------------------

	getState(): SyncState {
		return this.state;
	}

	/** Appelle `listener` à chaque changement d'état (et tout de suite avec l'état actuel). */
	subscribe(listener: (state: SyncState) => void): () => void {
		this.listeners.add(listener);
		listener(this.state);
		return () => this.listeners.delete(listener);
	}

	private setState(patch: Partial<SyncState>) {
		this.state = { ...this.state, ...patch };
		for (const listener of this.listeners) listener(this.state);
	}

	private async refreshPending() {
		this.setState({ pending: await this.db.outbox.count() });
	}

	// --- Modifications locales ------------------------------------------------------------------

	/**
	 * Applique des opérations dans la base locale et les met en file d'attente, dans une même
	 * transaction : soit les deux sont faits, soit aucun.
	 */
	async mutate(operations: Operation[]) {
		await this.db.transaction('rw', this.db.todos, this.db.outbox, async () => {
			for (const op of operations) {
				await this.applyLocally(op);
				await this.db.outbox.add({ op, createdAt: this.now() });
			}
		});
		await this.refreshPending();
		this.schedule(this.debounceMs);
	}

	private async applyLocally(op: Operation) {
		if (op.type === 'delete') {
			await this.db.todos.delete(op.entityId);
			return;
		}
		const existing = await this.db.todos.get(op.entityId);
		const now = this.now();
		await this.db.todos.put({
			...op.data,
			id: op.entityId,
			createdBy: existing?.createdBy ?? this.userId,
			seq: existing?.seq ?? null,
			createdAt: existing?.createdAt ?? now,
			updatedAt: now
		});
	}

	// --- Cycle de vie ---------------------------------------------------------------------------

	/** Démarre la synchronisation automatique (navigateur uniquement). */
	start() {
		if (this.started) return;
		this.started = true;

		if (typeof window !== 'undefined') {
			const onOnline = () => this.schedule(0);
			const onVisible = () => {
				if (document.visibilityState === 'visible') this.schedule(0);
			};
			window.addEventListener('online', onOnline);
			document.addEventListener('visibilitychange', onVisible);
			this.cleanup.push(
				() => window.removeEventListener('online', onOnline),
				() => document.removeEventListener('visibilitychange', onVisible)
			);
		}

		void this.refreshPending();
		this.schedule(0);
	}

	stop() {
		this.started = false;
		if (this.timer !== null) this.timers.clear(this.timer);
		this.timer = null;
		for (const fn of this.cleanup.splice(0)) fn();
	}

	private schedule(delayMs: number) {
		if (!this.started) return;
		if (this.timer !== null) this.timers.clear(this.timer);
		this.timer = this.timers.set(() => {
			this.timer = null;
			void this.sync();
		}, delayMs);
	}

	/** Se résout quand aucune synchronisation n'est en cours. */
	async whenIdle() {
		while (this.running) await this.running;
	}

	// --- Synchronisation ------------------------------------------------------------------------

	/**
	 * Lance une synchronisation (envoi puis récupération). Si une synchronisation est déjà en
	 * cours, une seconde est enchaînée à sa suite, et la promesse renvoyée couvre les deux.
	 */
	sync(): Promise<void> {
		if (this.running) {
			this.rerun = true;
			return this.running;
		}
		this.running = this.runLoop().finally(() => {
			this.running = null;
		});
		return this.running;
	}

	private async runLoop() {
		do {
			this.rerun = false;
			await this.runOnce();
			// Après un échec, on attend le nouvel essai programmé plutôt que de réessayer aussitôt.
		} while (this.rerun && this.state.status === 'idle');
	}

	private async runOnce() {
		if (typeof navigator !== 'undefined' && navigator.onLine === false) {
			this.setState({ status: 'offline' });
			this.scheduleRetry();
			return;
		}

		this.setState({ status: 'syncing' });
		try {
			await this.push();
			await this.pull();
			this.failures = 0;
			this.setState({ status: 'idle', lastSyncedAt: this.now() });
			this.schedule(this.pollIntervalMs);
		} catch (err) {
			if (err instanceof HttpError && err.status === 401) {
				// Inutile d'insister : il faut se reconnecter. Rien n'est perdu, la file reste.
				this.setState({ status: 'unauthenticated' });
				return;
			}
			this.setState({ status: err instanceof HttpError ? 'error' : 'offline' });
			this.scheduleRetry();
		} finally {
			await this.refreshPending();
		}
	}

	private scheduleRetry() {
		const delay = this.retryDelaysMs[Math.min(this.failures, this.retryDelaysMs.length - 1)];
		this.failures++;
		this.schedule(delay);
	}

	private async request<T>(input: string, init?: RequestInit): Promise<T> {
		const response = await this.fetch(input, {
			...init,
			credentials: 'same-origin',
			headers: { 'content-type': 'application/json', ...init?.headers }
		});
		if (!response.ok) throw new HttpError(response.status);
		return response.json<T>();
	}

	/** Envoie la file d'attente, par lots, dans l'ordre. */
	private async push() {
		for (;;) {
			const batch = await this.db.outbox.orderBy('key').limit(MAX_OPERATIONS_PER_PUSH).toArray();
			if (batch.length === 0) return;

			const result = await this.request<PushResponse>('/api/sync/push', {
				method: 'POST',
				body: JSON.stringify({ operations: batch.map((entry) => entry.op) })
			});

			const done = new Set([
				...result.applied,
				...result.duplicates,
				...result.rejected.map((r) => r.id)
			]);
			await this.db.transaction('rw', this.db.outbox, this.db.meta, async () => {
				await this.db.outbox.bulkDelete(
					batch.filter((entry) => done.has(entry.op.id)).map((entry) => entry.key!)
				);
				// Une opération refusée laisse la base locale différente du serveur : on
				// recharge tout au prochain pull pour revenir à la version du serveur.
				if (result.rejected.length > 0) await this.db.setMeta(FULL_RESYNC_KEY, true);
			});

			// Le serveur n'a pas répondu pour certaines opérations : on évite de boucler.
			if (done.size < batch.length) return;
		}
	}

	/** Récupère les changements du serveur depuis le dernier curseur. */
	private async pull() {
		const fullResync = await this.db.getMeta(FULL_RESYNC_KEY, false);
		let cursor = fullResync ? 0 : await this.db.getMeta(CURSOR_KEY, 0);
		const seen = new Set<string>();

		for (;;) {
			const page = await this.request<PullResponse>(`/api/sync/pull?since=${cursor}`);
			await this.db.transaction('rw', this.db.todos, this.db.outbox, this.db.meta, async () => {
				for (const record of page.changes.todos) {
					seen.add(record.id);
					await this.applyRemote(record);
				}
				await this.db.setMeta(CURSOR_KEY, page.cursor);
			});
			cursor = page.cursor;
			if (!page.hasMore) break;
		}

		if (fullResync) {
			// Tâches locales jamais acceptées par le serveur (opération refusée) : on les retire.
			await this.db.transaction('rw', this.db.todos, this.db.outbox, this.db.meta, async () => {
				const orphans = await this.db.todos
					.filter((t) => t.seq === null && !seen.has(t.id))
					.toArray();
				for (const todo of orphans) {
					if ((await this.db.outbox.where('op.entityId').equals(todo.id).count()) === 0) {
						await this.db.todos.delete(todo.id);
					}
				}
				await this.db.setMeta(FULL_RESYNC_KEY, false);
			});
		}
	}

	private async applyRemote(record: TodoRecord) {
		// Une modification locale pas encore envoyée l'emporte : on ne l'écrase pas. Le serveur
		// renverra sa version finale au prochain passage, une fois la modification envoyée.
		if ((await this.db.outbox.where('op.entityId').equals(record.id).count()) > 0) return;

		if (record.deletedAt !== null) {
			await this.db.todos.delete(record.id);
			return;
		}
		const todo: LocalTodo = {
			id: record.id,
			title: record.title,
			notes: record.notes,
			assigneeId: record.assigneeId,
			category: record.category,
			dueDate: record.dueDate,
			doneAt: record.doneAt,
			createdBy: record.createdBy,
			seq: record.seq,
			createdAt: record.createdAt,
			updatedAt: record.updatedAt
		};
		await this.db.todos.put(todo);
	}
}
