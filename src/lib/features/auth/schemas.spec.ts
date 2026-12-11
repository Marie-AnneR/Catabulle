import { describe, expect, it } from 'vitest';
import { fieldErrors, signupSchema } from './schemas';

describe('signupSchema', () => {
	it("normalise l'email et ignore un code vide", () => {
		const result = signupSchema.parse({
			displayName: '  Marie  ',
			email: '  Marie@Example.COM ',
			password: 'assez-long-pour-passer',
			inviteCode: ''
		});
		expect(result).toEqual({
			displayName: 'Marie',
			email: 'marie@example.com',
			password: 'assez-long-pour-passer',
			inviteCode: undefined
		});
	});

	it('renvoie une erreur par champ invalide', () => {
		const result = signupSchema.safeParse({
			displayName: '',
			email: 'pas-un-email',
			password: 'court'
		});
		expect(result.success).toBe(false);
		if (result.success) return;
		expect(Object.keys(fieldErrors(result.error)).sort()).toEqual([
			'displayName',
			'email',
			'password'
		]);
	});
});
