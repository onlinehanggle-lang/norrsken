<script lang="ts">
  import { Tween } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';
  import type { Snippet } from 'svelte';

  let {
    value = 0,
    size = 120,
    stroke = 11,
    from = '#3DDBB0',
    to = '#8E7CF0',
    track = 'rgba(255,255,255,0.08)',
    children,
  }: {
    value?: number;
    size?: number;
    stroke?: number;
    from?: string;
    to?: string;
    track?: string;
    children?: Snippet;
  } = $props();

  const uid = `rg${Math.random().toString(36).slice(2, 8)}`;
  const progress = new Tween(0, { duration: 1100, easing: cubicOut });
  $effect(() => {
    progress.target = Math.max(0, Math.min(1, value));
  });

  const r = $derived((size - stroke) / 2);
  const circ = $derived(2 * Math.PI * r);
  const complete = $derived(value >= 1);
</script>

<div class="ring" style:width="{size}px" style:height="{size}px" class:complete>
  <svg width={size} height={size} viewBox="0 0 {size} {size}">
    <defs>
      <linearGradient id={uid} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color={from} />
        <stop offset="1" stop-color={to} />
      </linearGradient>
    </defs>
    <circle cx={size / 2} cy={size / 2} {r} stroke={track} stroke-width={stroke} fill="none" />
    <circle
      cx={size / 2}
      cy={size / 2}
      {r}
      stroke="url(#{uid})"
      stroke-width={stroke}
      fill="none"
      stroke-linecap="round"
      stroke-dasharray="{circ} {circ}"
      stroke-dashoffset={circ * (1 - progress.current)}
      transform="rotate(-90 {size / 2} {size / 2})"
      class="arc"
    />
  </svg>
  <div class="inner">{@render children?.()}</div>
</div>

<style>
  .ring {
    position: relative;
    flex: none;
  }
  .ring svg {
    position: absolute;
    inset: 0;
    overflow: visible;
  }
  .arc {
    filter: drop-shadow(0 0 6px rgba(61, 219, 176, 0.45));
  }
  .complete .arc {
    filter: drop-shadow(0 0 10px rgba(61, 219, 176, 0.75));
  }
  .inner {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    text-align: center;
  }
</style>
