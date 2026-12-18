<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLInputAttributes, 'value' | 'defaultValue'> {
		label: string;
		/** Valeur initiale du champ (voir plus bas pourquoi elle n'est pas « contrôlée »). */
		value?: string | null;
		name: string;
		error?: string;
		hint?: string;
	}

	// `value` est transmis comme `defaultValue` : la valeur initiale est rendue côté serveur, mais
	// l'hydratation n'écrase pas ce que l'utilisateur a déjà tapé (téléphone lent, saisie rapide).
	let { label, name, error, hint, id = name, value, ...rest }: Props = $props();
	const describedBy = $derived(error ? `${id}-error` : hint ? `${id}-hint` : undefined);
</script>

<div class="flex flex-col gap-1">
	<label for={id} class="text-sm font-medium">{label}</label>
	<input
		{id}
		{name}
		defaultValue={value}
		aria-invalid={error ? 'true' : undefined}
		aria-describedby={describedBy}
		class="rounded-xl border-rose-soft bg-white px-3 py-2.5 focus:border-rose focus:ring-rose aria-invalid:border-rose-deep"
		{...rest}
	/>
	{#if error}
		<p id="{id}-error" class="text-sm text-rose-deep">{error}</p>
	{:else if hint}
		<p id="{id}-hint" class="text-sm text-ink/60">{hint}</p>
	{/if}
</div>
