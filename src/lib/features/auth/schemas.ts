import { z } from 'zod';

const email = z
	.string()
	.trim()
	.toLowerCase()
	.pipe(z.email({ error: 'Adresse email invalide.' }));

export const loginSchema = z.object({
	email,
	password: z.string().min(1, { error: 'Mot de passe requis.' }).max(256)
});

export const signupSchema = z.object({
	displayName: z
		.string()
		.trim()
		.min(1, { error: 'Choisis un prénom ou un surnom.' })
		.max(50, { error: '50 caractères maximum.' }),
	email,
	password: z
		.string()
		.min(10, { error: 'Au moins 10 caractères.' })
		.max(256, { error: '256 caractères maximum.' }),
	inviteCode: z
		.string()
		.trim()
		.max(20)
		.optional()
		.transform((v) => (v ? v : undefined))
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;

/** Message d'erreur par champ (`form` pour une erreur générale), affiché sous les champs. */
export type FormErrors = Partial<Record<string, string>>;

/** Premier message d'erreur par champ, pour l'affichage dans un formulaire. */
export function fieldErrors(error: z.ZodError): FormErrors {
	const result: FormErrors = {};
	for (const issue of error.issues) {
		const key = String(issue.path[0] ?? 'form');
		result[key] ??= issue.message;
	}
	return result;
}
