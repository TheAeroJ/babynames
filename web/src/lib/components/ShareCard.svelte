<!-- A button that makes a picture of a name's history to save or send. See lib/card.ts. -->
<script lang="ts">
	import { CARD, cardContent, makeCard } from '#lib/card.ts';
	import type { Family, Meta, NameData } from '#lib/types.ts';

	interface Props {
		name: string;
		/** The name's data, or its family's. */
		data: NameData | Promise<Family | null>;
		meta: Meta;
	}
	let { name, data, meta }: Props = $props();

	let dialog: HTMLDialogElement;
	let picture = $state.raw<{ file: File; url: string; alt: string } | null>(null);
	let failed = $state(false);

	async function open() {
		failed = false;
		dialog.showModal();
		try {
			const found = await data;
			if (!found) throw new Error('no data');
			const card = cardContent(name, found, meta);
			const blob = await makeCard(card);
			picture = {
				file: new File([blob], `${name.toLowerCase()}.png`, { type: blob.type }),
				url: URL.createObjectURL(blob),
				alt: `${name}. ${card.sentence} ${card.facts.map((f) => `${f.value} ${f.caption}`).join(', ')}.`
			};
		} catch {
			failed = true;
		}
	}

	function cleanUp() {
		if (picture) URL.revokeObjectURL(picture.url);
		picture = null;
	}

	// Phones can pass the picture to another app, but only over HTTPS. Saving it always works.
	let canShare = $derived(picture !== null && !!navigator.canShare?.({ files: [picture.file] }));
	async function share() {
		// Closing the share sheet counts as an error, but there's nothing to do about it.
		await navigator.share({ files: [picture!.file] }).catch(() => {});
	}
</script>

<button type="button" class="button" onclick={open}>Make a card</button>

<!-- SVELTE: <dialog> is plain HTML. Opened with showModal(), the browser handles the backdrop,
     keeps the focus inside, and closes it on Escape. `onclose` runs however it's closed. -->
<dialog bind:this={dialog} aria-labelledby="card-heading" onclose={cleanUp}>
	<h2 id="card-heading">A card for {name}</h2>
	{#if picture}
		<img src={picture.url} alt={picture.alt} width={CARD.width} height={CARD.height} />
	{:else if failed}
		<p>The card couldn't be made. Close this and try again.</p>
	{:else}
		<div class="waiting" style:aspect-ratio="{CARD.width} / {CARD.height}"></div>
	{/if}
	<div class="actions">
		{#if picture}
			<a class="button primary" href={picture.url} download={picture.file.name}>Save picture</a>
			{#if canShare}<button type="button" class="button" onclick={share}>Share…</button>{/if}
		{/if}
		<button type="button" class="button" onclick={() => dialog.close()}>Close</button>
	</div>
</dialog>

<style>
	dialog {
		width: min(calc(100vw - 2rem), 760px);
		padding: 1.25rem;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
		color: var(--ink);
	}
	dialog::backdrop {
		background: rgb(0 0 0 / 0.5);
	}
	img,
	.waiting {
		display: block;
		width: 100%;
		height: auto;
		border: 1px solid var(--line);
		border-radius: 8px;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
		margin-top: 1rem;
	}
</style>
