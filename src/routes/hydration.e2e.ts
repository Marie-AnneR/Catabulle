import { expect, test } from '@playwright/test';

// Sur un téléphone lent, on peut commencer à taper avant que le JavaScript soit chargé.
// L'hydratation ne doit pas effacer ce qui a déjà été saisi.
test("la saisie faite avant l'hydratation est conservée", async ({ page }) => {
	let releaseScripts!: () => void;
	const scriptsBlocked = new Promise<void>((resolve) => (releaseScripts = resolve));
	await page.route(/\/_app\/immutable\/.*\.js$/, async (route) => {
		await scriptsBlocked;
		await route.continue();
	});

	await page.goto('/signup?code=ABCD-EFGH', { waitUntil: 'domcontentloaded' });
	const code = page.getByLabel("Code d'invitation (facultatif)");
	const email = page.getByLabel('Email');
	await expect(code).toHaveValue('ABCD-EFGH');
	await email.fill('rapide@example.com');

	releaseScripts();
	await page.waitForLoadState('networkidle');

	await expect(email).toHaveValue('rapide@example.com');
	await expect(code).toHaveValue('ABCD-EFGH');
});
