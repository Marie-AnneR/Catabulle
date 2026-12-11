import { describe, expect, it } from 'vitest';
import {
	generateInviteCode,
	hashPassword,
	normalizeInviteCode,
	sha256Hex,
	timingSafeEqual,
	verifyPassword
} from './crypto';

describe('hashPassword / verifyPassword', () => {
	it('accepte le bon mot de passe et refuse un mauvais', async () => {
		const hash = await hashPassword('un mot de passe solide');
		expect(hash).toMatch(/^pbkdf2-sha256\$100000\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
		expect(await verifyPassword('un mot de passe solide', hash)).toBe(true);
		expect(await verifyPassword('un mot de passe solidE', hash)).toBe(false);
	});

	it('utilise un sel différent à chaque fois', async () => {
		expect(await hashPassword('identique')).not.toBe(await hashPassword('identique'));
	});

	it('refuse un hash mal formé sans lever d’erreur', async () => {
		expect(await verifyPassword('x', 'n-importe-quoi')).toBe(false);
		expect(await verifyPassword('x', 'bcrypt$10$abc$def')).toBe(false);
	});
});

describe('sha256Hex', () => {
	it('produit le hash attendu', async () => {
		expect(await sha256Hex('abc')).toBe(
			'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
		);
	});
});

describe('timingSafeEqual', () => {
	it('compare le contenu et la longueur', () => {
		expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true);
		expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false);
		expect(timingSafeEqual(new Uint8Array([1]), new Uint8Array([1, 2]))).toBe(false);
	});
});

describe("codes d'invitation", () => {
	it('génère un code XXXX-XXXX sans caractères ambigus', () => {
		for (let i = 0; i < 50; i++) {
			expect(generateInviteCode()).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
		}
	});

	it('normalise une saisie approximative', () => {
		expect(normalizeInviteCode(' abcd efgh ')).toBe('ABCD-EFGH');
		expect(normalizeInviteCode('abcdefgh')).toBe('ABCD-EFGH');
		expect(normalizeInviteCode('ABCD-EFGH')).toBe('ABCD-EFGH');
	});
});
