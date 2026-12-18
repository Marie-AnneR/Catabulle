<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import TextField from '#lib/components/ui/TextField.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let submitting = $state(false);
</script>

<svelte:head>
	<title>Connexion · Catabulle</title>
</svelte:head>

<main class="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-6 py-12">
	<header class="text-center">
		<h1 class="text-3xl font-semibold">Catabulle</h1>
		<p class="mt-2 text-ink/70">Notre petit espace à nous deux.</p>
	</header>

	<form
		method="POST"
		class="flex flex-col gap-4"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				await update();
				submitting = false;
			};
		}}
	>
		<TextField
			label="Email"
			name="email"
			type="email"
			autocomplete="email"
			required
			value={form?.email ?? ''}
			error={form?.errors?.email}
		/>
		<TextField
			label="Mot de passe"
			name="password"
			type="password"
			autocomplete="current-password"
			required
			error={form?.errors?.password}
		/>

		{#if form?.errors?.form}
			<p role="alert" class="rounded-xl bg-rose-soft px-3 py-2 text-sm">{form.errors.form}</p>
		{/if}

		<button
			class="rounded-xl bg-rose px-4 py-2.5 font-medium text-white hover:bg-rose-deep disabled:opacity-60"
			disabled={submitting}
		>
			Se connecter
		</button>
	</form>

	<p class="text-center text-sm text-ink/70">
		Pas encore de compte ? <a
			href={resolve('/signup')}
			class="font-medium text-rose-deep underline"
		>
			S'inscrire
		</a>
	</p>
</main>
