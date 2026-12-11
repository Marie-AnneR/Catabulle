<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import TextField from '#lib/components/ui/TextField.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let submitting = $state(false);
</script>

<svelte:head>
	<title>Inscription · Catabulle</title>
</svelte:head>

<main class="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-12">
	<header class="text-center">
		<h1 class="text-3xl font-semibold">Créer un compte</h1>
		<p class="mt-2 text-ink/70">
			Tu as reçu un code ? Saisis-le pour rejoindre ton/ta partenaire. Sinon, laisse le champ vide
			pour créer votre espace.
		</p>
	</header>

	<form
		method="POST"
		class="flex flex-col gap-4"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				await update({ reset: false });
				submitting = false;
			};
		}}
	>
		<TextField
			label="Prénom ou surnom"
			name="displayName"
			autocomplete="nickname"
			required
			maxlength={50}
			value={form?.values?.displayName ?? ''}
			error={form?.errors?.displayName}
		/>
		<TextField
			label="Email"
			name="email"
			type="email"
			autocomplete="email"
			required
			value={form?.values?.email ?? ''}
			error={form?.errors?.email}
		/>
		<TextField
			label="Mot de passe"
			name="password"
			type="password"
			autocomplete="new-password"
			required
			minlength={10}
			hint="10 caractères minimum."
			error={form?.errors?.password}
		/>
		<TextField
			label="Code d'invitation (facultatif)"
			name="inviteCode"
			autocomplete="off"
			autocapitalize="characters"
			placeholder="ABCD-EFGH"
			value={form?.values?.inviteCode ?? data.inviteCode}
			error={form?.errors?.inviteCode}
		/>

		<button
			class="rounded-xl bg-rose px-4 py-2.5 font-medium text-white hover:bg-rose-deep disabled:opacity-60"
			disabled={submitting}
		>
			Créer mon compte
		</button>
	</form>

	<p class="text-center text-sm text-ink/70">
		Déjà un compte ? <a href={resolve('/login')} class="font-medium text-rose-deep underline">
			Se connecter
		</a>
	</p>
</main>
