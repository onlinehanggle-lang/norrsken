<script lang="ts">
  import { onMount } from 'svelte';
  import TopBar from '../ui/TopBar.svelte';
  import WordCard from '../ui/WordCard.svelte';
  import { data, refreshDue } from '../lib/app.svelte';
  import { router } from '../lib/router.svelte';
  import { db } from '../lib/db/schema';
  import { retrievability } from '../lib/srs/scheduler';
  import type { CardRow } from '../lib/srs/queue';
  import { setSuspended } from '../lib/srs/session';

  let { id }: { id: string } = $props();
  const word = $derived(data.lexicon.get(id));
  let cards = $state.raw<CardRow[]>([]);

  onMount(load);
  async function load() {
    cards = (await db.cards.bulkGet([`w:${id}:u`, `w:${id}:p`])).filter((c): c is CardRow => !!c);
  }

  const suspended = $derived(cards.length > 0 && cards.every((c) => c.suspended));

  async function toggleSuspend() {
    for (const c of cards) await setSuspended(c.id, !suspended);
    await load();
    void refreshDue();
  }

  function when(ts: number): string {
    const d = Math.round((ts - Date.now()) / 86_400_000);
    if (d <= 0) return 'today';
    if (d === 1) return 'tomorrow';
    if (d < 30) return `in ${d} days`;
    if (d < 365) return `in ${Math.round(d / 30)} months`;
    return `in ${(d / 365).toFixed(1)} years`;
  }
</script>

<div class="screen">
  <TopBar title="Word" onback={() => router.back('/words')} />
  {#if word}
    <WordCard {word} autoplay={false} />
    {#if cards.length}
      <section class="glass stats">
        {#each cards as c (c.id)}
          <div class="cstat">
            <div class="label">{c.dir === 'u' ? 'Understanding (read · listen)' : 'Producing (type · speak)'}</div>
            <div class="grid">
              <div><div class="num v">{Math.round(retrievability(c.fsrs, Date.now()) * 100)}%</div><div class="tiny faint">recall now</div></div>
              <div><div class="num v">{c.fsrs.reps}</div><div class="tiny faint">reviews</div></div>
              <div><div class="num v">{c.fsrs.lapses}</div><div class="tiny faint">forgotten</div></div>
              <div><div class="v small">{c.suspended ? 'paused' : when(c.due)}</div><div class="tiny faint">next</div></div>
            </div>
          </div>
        {/each}
        <button class="btn btn-ghost btn-sm" onclick={toggleSuspend}>{suspended ? 'Resume reviews of this word' : 'Pause reviews of this word'}</button>
      </section>
    {/if}
  {:else}
    <p class="muted">Word not found.</p>
  {/if}
</div>

<style>
  .stats {
    margin-top: 14px;
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .cstat {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }
  .v {
    font-size: 20px;
    font-weight: 600;
  }
</style>
