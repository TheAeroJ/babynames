<!-- A short burst of confetti, for a new best score. Hidden if the visitor prefers less motion. -->
<script lang="ts">
	const pieces = Array.from({ length: 36 }, (_, i) => ({
		color: `var(--series-${(i % 6) + 1})`,
		left: Math.random() * 100,
		delay: Math.random() * 0.4,
		spin: Math.random() * 720 - 360
	}));
</script>

<div aria-hidden="true">
	<!-- SVELTE: `style:--spin` sets a CSS variable, which the animation below can use. -->
	{#each pieces as p, i (i)}
		<i
			style:left="{p.left}%"
			style:background={p.color}
			style:animation-delay="{p.delay}s"
			style:--spin="{p.spin}deg"
		></i>
	{/each}
</div>

<style>
	div {
		position: fixed;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 20;
	}
	i {
		position: absolute;
		top: -12px;
		width: 8px;
		height: 12px;
		border-radius: 2px;
		animation: fall 1.8s ease-in both;
	}
	@keyframes fall {
		to {
			transform: translateY(105vh) rotate(var(--spin));
			opacity: 0.4;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		div {
			display: none;
		}
	}
</style>
