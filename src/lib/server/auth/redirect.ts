/** Cible de `?redirectTo=` après connexion. N'accepte qu'un chemin interne, jamais un autre site. */
export function safeRedirectTarget(url: URL): string {
	const target = url.searchParams.get('redirectTo');
	if (!target || !target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) {
		return '/';
	}
	// Vérification finale : le chemin doit rester sur la même origine une fois résolu.
	return new URL(target, url).origin === url.origin ? target : '/';
}
