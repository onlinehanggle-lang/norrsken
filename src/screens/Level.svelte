<script lang="ts">
  import TopBar from '../ui/TopBar.svelte';
  import Icon from '../ui/Icon.svelte';
  import Md from '../ui/Md.svelte';
  import { app, data } from '../lib/app.svelte';
  import { router } from '../lib/router.svelte';
  import { currentLevel } from '../lib/progress';
  import { loadLevel } from '../lib/content/loader';
  import type { LevelContent } from '../lib/content/types';

  let { id }: { id: string } = $props();

  const meta = $derived(data.catalog?.levels.find((l) => l.id === id));
  const row = $derived(app.levels[id]);
  const isCurrent = $derived(!!data.catalog && currentLevel(data.catalog, app.levels)?.id === id);
  const status = $derived(row?.status ?? 'locked');

  let content = $state<LevelContent | null>(null);
  $effect(() => {
    const m = meta;
    content = null;
    if (m?.ready) loadLevel(m).then((c) => (content = c)).catch(() => (content = null));
  });

  const words = $derived(meta ? meta.words.map((w) => data.lexicon.get(w)).filter((w) => !!w) : []);
  const showWords = $derived(status === 'taught' || status === 'done');
  const kindLabel: Record<string, string> = { pron: 'Pronunciation', grammar: 'Grammar', vocab: 'Vocabulary' };
  const btnClass: Record<string, string> = { pron: 'btn-sky', grammar: 'btn-violet', vocab: 'btn-primary' };
</script>

<div class="screen">
  <TopBar title={meta ? `Level ${meta.n}` : 'Level'} onback={() => router.back('/')} />

  {#if !meta}
    <p class="muted">This level doesn’t exist.</p>
  {:else}
    <section class="hero k-{meta.kind} enter">
      <div class="label kind">{kindLabel[meta.kind]}{meta.ref ? ` · ${meta.ref}` : ''}</div>
      <h1>{meta.title}</h1>
      {#if meta.subtitle}<p class="muted">{meta.subtitle}</p>{/if}
      {#if status === 'done'}
        <div class="chip on"><Icon name="check" size={15} stroke={2.6} /> Done{row?.bestScore ? ` · best ${Math.round(row.bestScore * 100)}%` : ''}{row?.testedOut ? ' · tested out' : ''}</div>
      {/if}
    </section>

    {#if content?.intro}
      <div class="glass card intro"><Md text={content.intro} /></div>
    {/if}

    {#if meta.kind === 'vocab' || meta.words.length}
      <section class="glass card">
        <div class="label">{meta.kind === 'vocab' ? 'Words in this level' : 'New words in this lesson'} · {meta.words.length}</div>
        {#if showWords}
          <div class="words">
            {#each words as w (w.id)}
              <button class="wchip" onclick={() => router.go(`/words/${w.id}`)}><span class="sv">{w.display}</span><span class="faint">{w.en.split(';')[0]}</span></button>
            {/each}
          </div>
        {:else}
          <p class="muted small">You’ll meet them in the lesson, each with a memory hook and a drawing.</p>
        {/if}
      </section>
    {/if}

    <div class="actions">
      {#if !meta.ready}
        <div class="glass card muted">This level’s content arrives in the next batch.</div>
      {:else if status === 'locked' && !isCurrent}
        <div class="glass card muted row"><Icon name="lock" size={18} /> Finish the levels before this one first.</div>
      {:else if status === 'open'}
        <button class="btn {btnClass[meta.kind]} btn-block" onclick={() => router.go(`/level/${id}/teach`)}>Start lesson <Icon name="arrowRight" size={18} /></button>
        <button class="btn btn-ghost btn-block" onclick={() => router.go(`/level/${id}/test`)}>I know this already: test out</button>
      {:else if status === 'taught'}
        <button class="btn {btnClass[meta.kind]} btn-block" onclick={() => router.go(`/level/${id}/practice`)}>Practice <Icon name="arrowRight" size={18} /></button>
        <button class="btn btn-glass btn-block" onclick={() => router.go(`/level/${id}/teach`)}>Go through the lesson again</button>
      {:else}
        <button class="btn btn-glass btn-block" onclick={() => router.go(`/level/${id}/practice`)}>Practice again</button>
        <button class="btn btn-ghost btn-block" onclick={() => router.go(`/level/${id}/teach`)}>Review the lesson</button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .hero {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 6px 0 18px;
    align-items: flex-start;
  }
  .hero h1 {
    font-size: 32px;
  }
  .k-pron .kind {
    color: var(--sky);
  }
  .k-grammar .kind {
    color: var(--violet);
  }
  .k-vocab .kind {
    color: var(--teal);
  }
  .card {
    margin-bottom: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .words {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .wchip {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    padding: 8px 12px;
    border-radius: 14px;
    background: var(--glass);
    border: 1px solid var(--line);
    font-size: 15px;
    line-height: 1.25;
  }
  .wchip .faint {
    font-size: 12.5px;
  }
  .actions {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-top: 8px;
  }
</style>
