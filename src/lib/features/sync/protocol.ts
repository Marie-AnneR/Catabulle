// Protocole de synchronisation entre les appareils et le serveur, partagé par les deux côtés.
//
// - Envoi (POST /api/sync/push) : l'appareil envoie ses opérations en attente. Chaque opération a
//   un identifiant unique : renvoyée deux fois (réseau coupé au mauvais moment), elle n'est
//   appliquée qu'une fois.
// - Récupération (GET /api/sync/pull?since=N) : le serveur renvoie tout ce qui a changé dans
//   l'espace du couple depuis le numéro de séquence N, suppressions comprises.
import { z } from 'zod';
import { todoDataSchema, type TodoRecord } from '../todos/schema';

export const MAX_OPERATIONS_PER_PUSH = 100;
export const MAX_CHANGES_PER_PULL = 500;

const operationBase = { id: z.uuid(), entityId: z.uuid() };

export const operationSchema = z.discriminatedUnion('type', [
	z.object({
		...operationBase,
		entity: z.literal('todo'),
		type: z.literal('upsert'),
		data: todoDataSchema
	}),
	z.object({ ...operationBase, entity: z.literal('todo'), type: z.literal('delete') })
]);

export type Operation = z.infer<typeof operationSchema>;
export type OperationInput = z.input<typeof operationSchema>;

export const pushRequestSchema = z.object({
	operations: z.array(operationSchema).min(1).max(MAX_OPERATIONS_PER_PUSH)
});

export interface PushResponse {
	/** Opérations appliquées par cet envoi. */
	applied: string[];
	/** Opérations déjà appliquées lors d'un envoi précédent : rien n'a été refait. */
	duplicates: string[];
	/** Opérations refusées (donnée invalide pour cet espace). Inutile de les renvoyer. */
	rejected: { id: string; reason: string }[];
}

export const pullQuerySchema = z.object({
	since: z.coerce.number().int().nonnegative().default(0),
	limit: z.coerce.number().int().min(1).max(MAX_CHANGES_PER_PULL).default(MAX_CHANGES_PER_PULL)
});

export interface PullResponse {
	changes: { todos: TodoRecord[] };
	/** Numéro à renvoyer comme `since` au prochain appel. */
	cursor: number;
	/** `true` s'il reste des changements : rappeler immédiatement avec le nouveau curseur. */
	hasMore: boolean;
}
