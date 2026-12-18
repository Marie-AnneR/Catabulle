<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const partner = $derived(data.couple.members.find((m) => m.id !== data.user.id));
	const inviteLink = $derived(
		data.couple.inviteCode
			? `${page.url.origin}/signup?code=${encodeURIComponent(data.couple.inviteCode)}`
			: null
	);

	async function copyInviteLink() {
		if (!inviteLink) return;
		try {
			await navigator.clipboard.writeText(inviteLink);
			toast.success('Lien copié !');
		} catch {
			toast.error('Impossible de copier le lien.');
		}
	}
</script>

<svelte:head>
	<title>Catabulle</title>
</svelte:head>

<main class="mx-auto flex max-w-lg flex-col gap-6 px-6 py-10">
	<header class="flex items-center justify-between gap-4">
		<h1 class="text-2xl font-semibold">Coucou {data.user.displayName} 💌</h1>
		<form method="POST" action={resolve('/logout')}>
			<button class="text-sm text-ink/70 underline hover:text-ink">Se déconnecter</button>
		</form>
	</header>

	{#if partner}
		<p>Votre espace est complet : toi et {partner.displayName}.</p>
	{:else if data.couple.inviteCode}
		<section class="flex flex-col gap-3 rounded-2xl bg-white p-5 shadow-sm">
			<h2 class="font-semibold">Invite ton/ta partenaire</h2>
			<p class="text-sm text-ink/70">
				Envoie-lui ce code (ou le lien) pour qu'il/elle crée son compte et rejoigne votre espace.
			</p>
			<p class="text-center font-mono text-3xl tracking-widest" data-testid="invite-code">
				{data.couple.inviteCode}
			</p>
			<button
				type="button"
				class="rounded-xl bg-rose px-4 py-2.5 font-medium text-white hover:bg-rose-deep"
				onclick={copyInviteLink}
			>
				Copier le lien d'invitation
			</button>
		</section>
	{/if}
</main>
