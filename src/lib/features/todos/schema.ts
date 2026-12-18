import { z } from 'zod';

const optionalText = (max: number) =>
	z
		.string()
		.trim()
		.max(max)
		.nullable()
		.transform((v) => (v ? v : null));

/** Ce qu'un appareil envoie pour créer ou modifier une tâche (la tâche entière, pas un diff). */
export const todoDataSchema = z.object({
	title: z.string().trim().min(1).max(200),
	notes: optionalText(2000),
	/** Personne assignée, ou `null` pour « tous les deux ». */
	assigneeId: z.uuid().nullable(),
	category: optionalText(50),
	dueDate: z.iso.date().nullable(),
	/** Horodatage (ms) du moment où la tâche a été cochée, ou `null` si elle est à faire. */
	doneAt: z.number().int().nonnegative().nullable()
});

export type TodoData = z.infer<typeof todoDataSchema>;

/** Une tâche telle que le serveur la renvoie lors d'une synchronisation. Dates en millisecondes. */
export interface TodoRecord extends TodoData {
	id: string;
	createdBy: string | null;
	seq: number;
	/** Renseigné si la tâche a été supprimée : l'appareil doit la retirer. */
	deletedAt: number | null;
	createdAt: number;
	updatedAt: number;
}
