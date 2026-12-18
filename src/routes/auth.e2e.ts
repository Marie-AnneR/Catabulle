import { expect, test, type Page } from '@playwright/test';

// Emails uniques à chaque exécution : la base locale n'est pas vidée entre deux runs.
const run = Date.now().toString(36);
const alice = { name: 'Alice', email: `alice-${run}@example.com`, password: 'mot-de-passe-alice' };
const bob = { name: 'Bob', email: `bob-${run}@example.com`, password: 'mot-de-passe-bob' };
const carol = { name: 'Carol', email: `carol-${run}@example.com`, password: 'mot-de-passe-carol' };

async function signup(page: Page, user: typeof alice, inviteCode = '') {
	await page.goto('/signup');
	await page.getByLabel('Prénom ou surnom').fill(user.name);
	await page.getByLabel('Email').fill(user.email);
	await page.getByLabel('Mot de passe').fill(user.password);
	await page.getByLabel("Code d'invitation (facultatif)").fill(inviteCode);
	await page.getByRole('button', { name: 'Créer mon compte' }).click();
}

async function logout(page: Page) {
	await page.getByRole('button', { name: 'Se déconnecter' }).click();
	await expect(page).toHaveURL('/login');
}

test.describe.configure({ mode: 'serial' });

test('une page protégée renvoie vers la connexion', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveURL('/login');
});

test('deux personnes partagent un espace, une troisième ne peut pas le rejoindre', async ({
	page
}) => {
	await signup(page, alice);
	await expect(page.getByRole('heading', { name: /Coucou Alice/ })).toBeVisible();
	const inviteCode = (await page.getByTestId('invite-code').textContent())?.trim() ?? '';
	expect(inviteCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
	await logout(page);

	// Saisie volontairement approximative : minuscules, sans tiret.
	await signup(page, bob, inviteCode.toLowerCase().replace('-', ''));
	await expect(page.getByText('Votre espace est complet : toi et Alice.')).toBeVisible();
	await logout(page);

	await signup(page, carol, inviteCode);
	await expect(page.getByText("Ce code d'invitation n'est pas valide")).toBeVisible();

	await signup(page, { ...carol, email: alice.email.toUpperCase() });
	await expect(page.getByText('Un compte existe déjà avec cet email.')).toBeVisible();
});

test('connexion, mauvais mot de passe et redirection', async ({ page }) => {
	await page.goto('/login');
	await page.getByLabel('Email').fill(alice.email);
	await page.getByLabel('Mot de passe').fill('pas le bon');
	await page.getByRole('button', { name: 'Se connecter' }).click();
	await expect(page.getByRole('alert')).toHaveText('Email ou mot de passe incorrect.');

	await page.getByLabel('Mot de passe').fill(alice.password);
	await page.getByRole('button', { name: 'Se connecter' }).click();
	await expect(page.getByText('Votre espace est complet : toi et Bob.')).toBeVisible();

	const cookies = await page.context().cookies();
	const session = cookies.find((c) => c.name === 'catabulle_session');
	expect(session?.httpOnly).toBe(true);
	expect(session?.sameSite).toBe('Lax');
});

test("l'API refuse les requêtes anonymes et cross-origin", async ({ request }) => {
	expect((await request.get('/api/todos')).status()).toBe(401);
	const crossOrigin = await request.post('/api/todos', {
		headers: { origin: 'https://evil.example' },
		data: {}
	});
	expect(crossOrigin.status()).toBe(403);
});
