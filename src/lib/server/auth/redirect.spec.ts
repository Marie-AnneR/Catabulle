import { describe, expect, it } from 'vitest';
import { safeRedirectTarget } from './redirect';

const target = (redirectTo?: string) => {
	const url = new URL('https://catabulle.example/login');
	if (redirectTo !== undefined) url.searchParams.set('redirectTo', redirectTo);
	return safeRedirectTarget(url);
};

describe('safeRedirectTarget', () => {
	it('garde un chemin interne', () => {
		expect(target('/todos')).toBe('/todos');
		expect(target('/planning?week=2')).toBe('/planning?week=2');
	});

	it("revient à l'accueil sans paramètre", () => {
		expect(target()).toBe('/');
		expect(target('')).toBe('/');
	});

	it('refuse toute redirection vers un autre site', () => {
		expect(target('https://evil.example')).toBe('/');
		expect(target('//evil.example')).toBe('/');
		expect(target('/\\evil.example')).toBe('/');
		expect(target('javascript:alert(1)')).toBe('/');
	});
});
