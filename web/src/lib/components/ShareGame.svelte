<!-- Sends a score and the game's link. Uses the phone's share sheet or the clipboard. Browsers
     only offer those over HTTPS, so there's a plain text box to copy from as well. -->
<script lang="ts">
	let { text }: { text: string } = $props();

	let copied = $state(false);
	let message: string | null = $state(null);

	async function share() {
		const url = location.href;
		try {
			if (navigator.share) await navigator.share({ text, url });
			else {
				await navigator.clipboard.writeText(`${text} ${url}`);
				copied = true;
			}
		} catch (error) {
			// Closing the share sheet counts as an error, but needs no response.
			if ((error as Error).name !== 'AbortError') message = `${text} ${url}`;
		}
	}
</script>

<button type="button" class="button" onclick={share}>
	{copied ? 'Copied' : 'Challenge a friend'}
</button>
{#if message}
	<label>
		Copy this and send it:
		<input readonly value={message} onfocus={(e) => e.currentTarget.select()} />
	</label>
{/if}

<style>
	label {
		flex-basis: 100%;
		font-size: 0.875rem;
	}
	input {
		display: block;
		width: 100%;
		margin-top: 0.25rem;
		padding: 0.5rem 0.7rem;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--surface);
	}
</style>
