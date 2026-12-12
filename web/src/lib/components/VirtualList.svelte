<!--
	A scrolling list that stays fast with tens of thousands of rows. Only the rows in view
	(plus a few either side) are in the page; padding above them and a fixed total height keep
	the scrollbar honest. Every row must be exactly `rowHeight` pixels tall.
-->
<!-- SVELTE: `generics` gives the component a type parameter, like a generic function. Here the
     `row` snippet is typed to receive whatever kind of item is in `items`. -->
<script lang="ts" generics="T">
	import { untrack, type Snippet } from 'svelte';

	interface Props {
		items: T[];
		rowHeight: number;
		/** Describes the list to screen readers. */
		label: string;
		/** Draws one item. */
		row: Snippet<[T]>;
		/** Where the list is scrolled to, in pixels. Also sets the starting position. */
		scrollTop?: number;
	}
	let { items, rowHeight, label, row, scrollTop = $bindable(0) }: Props = $props();

	const EXTRA = 8; // rows drawn beyond each edge, so fast scrolling doesn't show gaps

	let height = $state(0);
	let inView = $derived(Math.ceil(height / rowHeight));
	// The list may have become shorter than the old scroll position, so keep within its end.
	let first = $derived(Math.min(Math.floor(scrollTop / rowHeight), Math.max(0, items.length - inView)));
	let start = $derived(Math.max(0, first - EXTRA));
	let visible = $derived(items.slice(start, first + inView + EXTRA));

	// SVELTE: an attachment is a function that runs with the element once it's in the page.
	// It re-runs if any state it reads changes; `untrack` reads without that, because this
	// should only set the starting position.
	function startPosition(node: HTMLElement) {
		node.scrollTop = untrack(() => scrollTop);
	}
</script>

<!-- tabindex lets keyboard users focus the box and scroll it with the arrow and page keys. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	class="viewport"
	role="region"
	aria-label={label}
	tabindex="0"
	bind:clientHeight={height}
	onscroll={(e) => (scrollTop = e.currentTarget.scrollTop)}
	{@attach startPosition}
>
	<ol style:height="{items.length * rowHeight}px" style:padding-top="{start * rowHeight}px">
		{#each visible as item, i (start + i)}
			<li style:height="{rowHeight}px" aria-setsize={items.length} aria-posinset={start + i + 1}>
				{@render row(item)}
			</li>
		{/each}
	</ol>
</div>

<style>
	.viewport {
		height: min(65vh, 900px);
		overflow-y: auto;
		/* The rows move as they're swapped in and out; don't let the browser "correct" for it. */
		overflow-anchor: none;
	}
	.viewport:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	ol {
		box-sizing: border-box;
		list-style: none;
		padding: 0;
		margin: 0;
	}
	li {
		box-sizing: border-box;
		overflow: hidden;
	}
</style>
