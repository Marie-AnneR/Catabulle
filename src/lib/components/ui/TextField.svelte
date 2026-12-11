<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends HTMLInputAttributes {
		label: string;
		name: string;
		error?: string;
		hint?: string;
	}

	let { label, name, error, hint, id = name, ...rest }: Props = $props();
	const describedBy = $derived(error ? `${id}-error` : hint ? `${id}-hint` : undefined);
</script>

<div class="flex flex-col gap-1">
	<label for={id} class="text-sm font-medium">{label}</label>
	<input
		{id}
		{name}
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
