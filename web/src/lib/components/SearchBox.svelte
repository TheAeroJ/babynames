<!--
	Type-ahead name search, following the ARIA "combobox with listbox" pattern so it works
	with a keyboard and screen readers: arrow keys move through results, Enter picks one,
	Escape closes the list.
-->
<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { loadSearchLetter } from '#lib/data.ts';
	import { formatCompact, formatPercent } from '#lib/format.ts';
	import { normalizeName } from '#lib/names.ts';
	import { searchNames } from '#lib/search.ts';
	import type { SearchRow } from '#lib/types.ts';

	// SVELTE: a component's inputs ("props") come from `$props()`. Destructuring with
	// defaults makes each one optional. The interface gives the props types.
	interface Props {
		placeholder?: string;
		label?: string;
		/** A smaller version for the header. */
		compact?: boolean;
		/** Called with the chosen name. By default, choosing a name opens its page. */
		onselect?: (name: string) => void;
	}
	let { placeholder = 'Type a name', label = 'Search names', compact = false, onselect }: Props =
		$props();

	// SVELTE: `$props.id()` gives an id that's unique to this instance of the component,
	// so two search boxes on one page don't clash.
	const id = $props.id();

	// SVELTE: `$state` makes a variable reactive: when it changes, everything that uses it
	// in the markup updates. `$state.raw` skips deep tracking, which suits a big array we
	// only ever replace, never change in place.
	let query = $state('');
	let rows: SearchRow[] = $state.raw([]);
	let rowsLetter = '';
	let open = $state(false);
	let active = $state(-1);
	// SVELTE: `bind:this` (in the markup below) stores the DOM element here once it exists.
	let box: HTMLElement;
	let list: HTMLElement;
	let input: HTMLInputElement;

	let results = $derived(open ? searchNames(rows, query) : []);
	let expanded = $derived(results.length > 0);

	// SVELTE: `onMount` runs once, when the component has started up in the browser. The page
	// arrives as ready-made HTML, so someone can click the box and type before that. Those
	// events went unheard, so catch up with them here.
	onMount(() => {
		if (document.activeElement === input) handleInput();
	});

	/** Open the list and make sure it has the names for the current text. */
	async function handleInput() {
		open = true;
		active = -1;
		const letter = query.trim()[0]?.toLowerCase() ?? '';
		if (!letter) return;
		if (letter !== rowsLetter) {
			const loaded = await loadSearchLetter(fetch, letter);
			// The user may have kept typing while the file loaded. Only use it if it still matches.
			if (query.trim()[0]?.toLowerCase() !== letter) return;
			rows = loaded;
			rowsLetter = letter;
		}
		// SVELTE: `tick()` waits until the DOM has caught up with the latest state.
		await tick();
		revealList();
	}

	/** On phones the on-screen keyboard can cover the list. If so, scroll the box to the top. */
	function revealList() {
		const view = window.visualViewport; // the part of the page the keyboard leaves visible
		if (!view || !expanded || !matchMedia('(pointer: coarse)').matches) return;
		if (list.getBoundingClientRect().bottom > view.offsetTop + view.height) {
			box.scrollIntoView({ block: 'start' });
		}
	}

	// Closing on every blur would be wrong: dismissing a phone's keyboard blurs the input
	// too, and the list must stay so a name can be tapped. So close only when focus moves
	// to another element, or on a press outside (a scroll ends in pointercancel instead).
	function handleFocusOut(event: FocusEvent) {
		const next = event.relatedTarget;
		if (next instanceof Node && !box.contains(next)) open = false;
	}
	function handleOutsidePress(event: PointerEvent) {
		if (event.target instanceof Node && !box.contains(event.target)) open = false;
	}

	function choose(name: string) {
		query = '';
		open = false;
		if (onselect) onselect(name);
		else goto(resolve('/name/[name]', { name }));
	}

	function handleKeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (!expanded) return;
			event.preventDefault();
			const step = event.key === 'ArrowDown' ? 1 : -1;
			active = (active + step + results.length) % results.length;
		} else if (event.key === 'Enter') {
			event.preventDefault();
			const pick = results[active]?.[0] ?? results[0]?.[0] ?? normalizeName(query);
			if (pick) choose(pick);
		} else if (event.key === 'Escape') {
			open = false;
		}
	}

	function share(row: SearchRow) {
		const f = row[1] / (row[1] + row[2]);
		return f >= 0.5 ? `${formatPercent(f)} F` : `${formatPercent(1 - f)} M`;
	}
</script>

<!-- SVELTE: `<svelte:document>` listens for events on the whole page. -->
<svelte:document onpointerup={handleOutsidePress} />

<div class="search" class:compact bind:this={box} onfocusout={handleFocusOut}>
	<label for="{id}-input" class:visually-hidden={compact}>{label}</label>
	<!-- SVELTE: `bind:value` keeps `query` and the input's text in sync, in both directions. -->
	<input
		bind:this={input}
		id="{id}-input"
		type="search"
		role="combobox"
		autocomplete="off"
		spellcheck="false"
		aria-autocomplete="list"
		aria-expanded={expanded}
		aria-controls="{id}-list"
		aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
		{placeholder}
		bind:value={query}
		oninput={handleInput}
		onkeydown={handleKeydown}
		onfocus={handleInput}
	/>
	<!-- SVELTE: `{#if}` and `{#each}` are template blocks. The `(row[0])` after `as` is a
	     key, which helps Svelte update the list efficiently when results change. -->
	<ul bind:this={list} id="{id}-list" role="listbox" aria-label="Matching names" hidden={!expanded}>
		{#each results as row, i (row[0])}
			<!-- mousedown's default would take focus away from the input, so it's prevented
			     (browsers move focus on mousedown, not pointerdown). Keyboard users never
			     focus the options: the input handles the arrow keys and Enter (the combobox
			     pattern). -->
			<!-- svelte-ignore a11y_click_events_have_key_events -->
			<li
				id="{id}-opt-{i}"
				role="option"
				aria-selected={i === active}
				onmousedown={(e) => e.preventDefault()}
				onclick={() => choose(row[0])}
			>
				<span class="name">{row[0]}</span>
				<span class="meta muted num">{share(row)} · {formatCompact(row[1] + row[2])} babies</span>
			</li>
		{/each}
	</ul>
</div>

<!-- SVELTE: styles here only apply to this component's own elements. -->
<style>
	.search {
		position: relative;
		scroll-margin-top: 8px;
	}
	label {
		display: block;
		font-weight: 600;
		margin-bottom: 0.4rem;
	}
	input {
		width: 100%;
		padding: 0.85rem 1rem;
		font-size: 1.25rem;
		border: 2px solid var(--line);
		border-radius: var(--radius);
		background: var(--surface);
	}
	input:focus {
		border-color: var(--accent);
		outline: none;
	}
	.compact input {
		padding: 0.4rem 0.7rem;
		font-size: 1rem;
		border-width: 1px;
	}
	ul {
		position: absolute;
		z-index: 20;
		left: 0;
		right: 0;
		margin: 4px 0 0;
		padding: 4px;
		list-style: none;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.12);
	}
	li {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
		padding: 0.5rem 0.75rem;
		border-radius: 6px;
		cursor: pointer;
	}
	li:hover,
	li[aria-selected='true'] {
		background: var(--accent-soft);
	}
	.name {
		font-weight: 600;
	}
	.meta {
		font-size: 0.85rem;
		white-space: nowrap;
	}
</style>
