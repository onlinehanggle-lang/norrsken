<script lang="ts">
  import { onMount, tick } from 'svelte';
  import Icon from './Icon.svelte';
  import { app, data } from '../lib/app.svelte';
  import { router } from '../lib/router.svelte';
  import { currentLevel } from '../lib/progress';
  import type { LevelMeta } from '../lib/content/types';

  const ROW = 78;
  const HEADER = 74;
  const AMP = 34;

  type Node = { meta: LevelMeta; x: number; y: number; state: 'done' | 'current' | 'locked' | 'soon' };
  type Header = { y: number; title: string; cefr: string };

  const layout = $derived.by(() => {
    const cat = data.catalog;
    if (!cat) return { nodes: [] as Node[], headers: [] as Header[], height: 0, path: '' };
    const cur = currentLevel(cat, app.levels);
    const nodes: Node[] = [];
    const headers: Header[] = [];
    let y = 10;
    let stage = -1;
    cat.levels.forEach((meta, i) => {
      if (meta.stage !== stage) {
        stage = meta.stage;
        const s = cat.stages.find((x) => x.n === stage);
        headers.push({ y, title: s?.title ?? '', cefr: s?.cefr ?? '' });
        y += HEADER;
      }
      const row = app.levels[meta.id];
      const state: Node['state'] = !meta.ready
        ? 'soon'
        : row?.status === 'done'
          ? 'done'
          : cur?.id === meta.id
            ? 'current'
            : 'locked';
      nodes.push({ meta, x: 62 + AMP * Math.sin(i * 0.85), y: y + ROW / 2, state });
      y += ROW;
    });
    // Smooth path through the node centres (Catmull-Rom → cubic Bézier).
    let path = '';
    nodes.forEach((n, i) => {
      if (i === 0) {
        path = `M${n.x} ${n.y}`;
        return;
      }
      const p0 = nodes[i - 2] ?? nodes[i - 1];
      const p1 = nodes[i - 1];
      const p2 = n;
      const p3 = nodes[i + 1] ?? n;
      const c1x = p1.x + (p2.x - p0.x) / 6;
      const c1y = p1.y + (p2.y - p0.y) / 6;
      const c2x = p2.x - (p3.x - p1.x) / 6;
      const c2y = p2.y - (p3.y - p1.y) / 6;
      path += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    });
    return { nodes, headers, height: y + 20, path };
  });

  const doneFraction = $derived.by(() => {
    const n = layout.nodes;
    const lastDone = n.findLastIndex((x) => x.state === 'done');
    return lastDone < 0 ? 0 : n[lastDone].y / layout.height;
  });

  let currentEl = $state<HTMLElement>();
  onMount(async () => {
    await tick();
    // Only jump down when the current level is out of sight; early on, keep the greeting visible.
    const top = currentEl?.getBoundingClientRect().top ?? 0;
    if (top > window.innerHeight * 0.85) currentEl?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
  });

  function open(n: Node) {
    router.go(`/level/${n.meta.id}`);
  }

  function subtitle(m: LevelMeta): string {
    if (m.subtitle) return m.subtitle;
    if (m.kind === 'vocab') return `${m.words.length} new words`;
    return m.kind === 'pron' ? 'Pronunciation' : 'Grammar';
  }
</script>

<div class="map" style:height="{layout.height}px">
  <svg class="lines" width="100%" height={layout.height} aria-hidden="true">
    <defs>
      <linearGradient id="trail" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3DDBB0" />
        <stop offset={doneFraction} stop-color="#8E7CF0" />
        <stop offset={Math.min(1, doneFraction + 0.0001)} stop-color="rgba(255,255,255,0.13)" />
        <stop offset="1" stop-color="rgba(255,255,255,0.08)" />
      </linearGradient>
    </defs>
    <path d={layout.path} fill="none" stroke="url(#trail)" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round" />
  </svg>

  {#each layout.headers as h (h.y)}
    <div class="stage" style:top="{h.y}px">
      <span class="label">{h.cefr}</span>
      <span class="stitle sv">{h.title}</span>
    </div>
  {/each}

  {#each layout.nodes as n (n.meta.id)}
    {#if n.state === 'current'}
      <button bind:this={currentEl} class="lvl {n.state} k-{n.meta.kind}" style:top="{n.y}px" onclick={() => open(n)}>
        <span class="node" style:left="{n.x}px">
          <span class="pulse"></span>
          <Icon name="star" size={22} fill stroke={1.2} />
        </span>
        <span class="info" style:left="{n.x + 40}px">
          <span class="num tiny lvl-n">Level {n.meta.n} · continue</span>
          <span class="title">{n.meta.title}</span>
          <span class="sub">{subtitle(n.meta)}</span>
        </span>
      </button>
    {:else}
      <button class="lvl {n.state} k-{n.meta.kind}" style:top="{n.y}px" onclick={() => open(n)}>
        <span class="node" style:left="{n.x}px">
          {#if n.state === 'done'}<Icon name="check" size={18} stroke={2.8} />
          {:else if n.state === 'locked'}<Icon name="lock" size={14} stroke={2} />
          {:else}<span class="soon">…</span>{/if}
        </span>
        <span class="info" style:left="{n.x + 34}px">
          <span class="num tiny lvl-n">Level {n.meta.n}</span>
          <span class="title">{n.meta.title}</span>
        </span>
      </button>
    {/if}
  {/each}
</div>

<style>
  .map {
    position: relative;
    margin-top: 8px;
  }
  .lines {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .stage {
    position: absolute;
    left: 0;
    right: 0;
    height: 58px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 2px;
    padding: 0 16px;
    border-radius: 18px;
    background: linear-gradient(90deg, rgba(142, 124, 240, 0.14), rgba(142, 124, 240, 0));
    border-left: 3px solid var(--violet);
  }
  .stitle {
    font-size: 19px;
    font-weight: 600;
  }
  .lvl {
    position: absolute;
    left: 0;
    right: 0;
    height: 64px;
    transform: translateY(-50%);
    text-align: left;
    content-visibility: auto;
    contain-intrinsic-size: 64px;
  }
  .node {
    position: absolute;
    top: 50%;
    width: 38px;
    height: 38px;
    margin: -19px 0 0 -19px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    transition: transform 0.15s var(--ease-out);
  }
  .lvl:active .node {
    transform: scale(0.9);
  }
  .info {
    position: absolute;
    top: 50%;
    right: 8px;
    transform: translateY(-50%);
    display: flex;
    flex-direction: column;
    line-height: 1.25;
    min-width: 0;
  }
  .lvl-n {
    color: var(--text-3);
    letter-spacing: 0.03em;
  }
  .title {
    font-family: var(--font-display);
    font-weight: 600;
    font-size: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sub {
    font-size: 13px;
    color: var(--text-2);
  }

  /* kinds */
  .k-pron {
    --c: var(--sky);
    --c2: #2c9fd4;
    --ink: var(--sky-ink);
  }
  .k-grammar {
    --c: var(--violet);
    --c2: #6550d6;
    --ink: var(--violet-ink);
  }
  .k-vocab {
    --c: var(--teal);
    --c2: #25b48e;
    --ink: var(--teal-ink);
  }

  .done .node {
    background: linear-gradient(135deg, var(--c), var(--c2));
    color: var(--ink);
    box-shadow: 0 0 18px -2px var(--c);
  }
  .done .title {
    color: var(--text);
  }
  .locked .node {
    background: rgba(255, 255, 255, 0.05);
    border: 1.5px solid rgba(255, 255, 255, 0.14);
    color: var(--text-3);
  }
  .locked .title {
    color: var(--text-3);
    font-weight: 500;
  }
  .soon .node {
    border: 1.5px dashed rgba(255, 255, 255, 0.18);
    color: var(--text-3);
  }
  .soon .title {
    color: var(--text-3);
    font-weight: 500;
  }
  .soon .info {
    opacity: 0.6;
  }
  .current {
    height: 78px;
  }
  .current .node {
    width: 54px;
    height: 54px;
    margin: -27px 0 0 -27px;
    background: radial-gradient(circle at 35% 30%, #fff8d6, var(--gold) 55%, #e9a93a);
    color: #3a2600;
    box-shadow:
      0 0 0 6px rgba(255, 214, 107, 0.16),
      0 0 34px rgba(255, 214, 107, 0.6);
  }
  .current .title {
    font-size: 18px;
    color: #fff;
  }
  .current .lvl-n {
    color: var(--gold);
    font-weight: 600;
  }
  .pulse {
    position: absolute;
    inset: -8px;
    border-radius: 50%;
    border: 2px solid rgba(255, 214, 107, 0.6);
    animation: pulse 2s ease-out infinite;
  }
  @keyframes pulse {
    from {
      transform: scale(0.85);
      opacity: 0.9;
    }
    to {
      transform: scale(1.5);
      opacity: 0;
    }
  }
</style>
