// Base locale du navigateur (IndexedDB via Dexie). C'est elle que l'interface lit et modifie :
// l'application reste utilisable sans réseau. Le moteur de synchronisation (sync.ts) la tient
// à jour avec le serveur.
import Dexie, { type EntityTable } from 'dexie';
import type { Operation } from '#lib/features/sync/protocol.ts';
import type { TodoData } from '#lib/features/todos/schema.ts';

/** Une tâche telle que stockée localement. */
export interface LocalTodo extends TodoData {
	id: string;
	createdBy: string | null;
	/** Numéro de séquence du serveur, ou `null` tant que la tâche n'a jamais été synchronisée. */
	seq: number | null;
	createdAt: number;
	updatedAt: number;
}

/** Opération faite localement et pas encore confirmée par le serveur. */
export interface OutboxEntry {
	/** Ordre d'ajout : les opérations sont envoyées dans cet ordre. */
	key?: number;
	op: Operation;
	createdAt: number;
}

interface MetaEntry {
	key: string;
	value: unknown;
}

export class LocalDb extends Dexie {
	todos!: EntityTable<LocalTodo, 'id'>;
	outbox!: EntityTable<OutboxEntry, 'key'>;
	meta!: EntityTable<MetaEntry, 'key'>;

	constructor(name: string) {
		super(name);
		this.version(1).stores({
			todos: 'id, seq',
			outbox: '++key, op.entityId',
			meta: 'key'
		});
	}

	async getMeta<T>(key: string, fallback: T): Promise<T> {
		const entry = await this.meta.get(key);
		return entry ? (entry.value as T) : fallback;
	}

	async setMeta(key: string, value: unknown) {
		await this.meta.put({ key, value });
	}
}

/**
 * Une base par utilisateur : si deux comptes se connectent sur le même appareil, leurs données
 * ne se mélangent pas.
 */
export function localDbName(userId: string) {
	return `catabulle-${userId}`;
}

export function openLocalDb(userId: string) {
	return new LocalDb(localDbName(userId));
}

/** Efface les données locales de l'utilisateur (à la déconnexion). */
export function deleteLocalDb(userId: string) {
	return Dexie.delete(localDbName(userId));
}
