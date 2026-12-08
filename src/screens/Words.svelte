<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from '../ui/Icon.svelte';
  import { db } from '../lib/db/schema';
  import { data } from '../lib/app.svelte';
  import { retrievability, isMature } from '../lib/srs/scheduler';
  import { router } from '../lib/router.svelte';
  import { normalize, stripDiacritics } from '../lib/check/normalize';

  type Row = { id: string; display: string; en: string; de: string; rank: number; r: number; lapses: number; leech: boolean; mature: boolean; created: number };

  let rows = $state<Row[]>([]);
  let loaded = $state(false);
  let q = $state('');
  let filter = $state<'all' | 'weak' | 'strong' | 'leech'>('all');
  let sort = $state<'rank' | 'weak' | 'recent'>('recent');

  onMount(async () => {
    const cards = await db.cards.where('kind').equals('word').toArray();
    const now = Date.now();
    const by = new Map<string, Row>();
    for (const c of cards) {
      const w = data.lexicon.get(c.itemId);
      if (!w) continue;
      const r = c.suspended ? 0 : retrievability(c.fsrs, now);
      const prev = by.get(w.id);
      if (!prev) {
        by.set(w.id, {
          id: w.id,
          display: w.display,
          en: w.en.split(';')[0],
          de: w.de,
          rank: w.rank,
          r,
          lapses: c.fsrs.lapses,
          leech: !!c.leech,
          mature: isMature(c.fsrs),
          created: c.createdAt,
        });
      } else {
        prev.r = (prev.r + r) / 2;
        prev.lapses = Math.max(prev.lapses, c.fsrs.lapses);
        prev.leech ||= !!c.leech;
        prev.mature &&= isMature(c.fsrs);
      }
    }
    rows = [...by.values()];
    loaded = true;
  });

  const shown = $derived.by(() => {
    const needle = stripDiacritics(normalize(q));
    let list = rows.filter((r) => {
      if (filter === 'weak' && r.r >= 0.8) return false;
      if (filter === 'strong' && !r.mature) return false;
      if (filter === 'leech' && !r.leech) return false;
      if (!needle) return true;
      return [r.display, r.en, r.de].some((s) => stripDiacritics(normalize(s)).includes(needle));
    });
    list = list.slice().sort((a, b) => (sort === 'rank' ? a.rank - b.rank : sort === 'weak' ? a.r - b.r : b.created - a.created || a.rank - b.rank));
    return list;
  });

  function color(r: number): string {
    return r >= 0.9 ? 'var(--teal)' : r >= 0.75 ? 'var(--sky)' : r >= 0.5 ? 'var(--amber)' : 'var(--coral)';
  }
</script>

<div class="screen">
  <header class="head">
    <h1>Words</h1>
    <div class="muted small">{rows.length} learned · {rows.filter((r) => r.mature).length} strong</div>
  </header>

  <div class="search">
    <Icon name="search" size={19} />
    <input bind:value={q} placeholder="Search Swedish, English or German" aria-label="Search words" autocomplete="off" />
  </div>

  <div class="chips">
    {#each [['all', 'All'], ['weak', 'Needs work'], ['strong', 'Strong'], ['leech', 'Slippery']] as [k, label] (k)}
      <button class="chip" class:on={filter === k} onclick={() => (filter = k as typeof filter)}>{label}</button>
    {/each}
    <span class="spacer"></span>
    <select bind:value={sort} class="sort" aria-label="Sort">
      <option value="recent">Newest</option>
      <option value="rank">Most common</option>
      <option value="weak">Weakest</option>
    </select>
  </div>

  {#if loaded && !rows.length}
    <div class="empty glass card">
      <Icon name="book" size={32} />
      <p>Words appear here once you’ve finished their lesson.</p>
    </div>
  {/if}

  <ul class="list">
    {#each shown as r (r.id)}
      <li>
        <button class="row-btn" onclick={() => router.go(`/words/${r.id}`)}>
          <span class="rank num">#{r.rank}</span>
          <span class="txt">
            <span class="sv w">{r.display}</span>
            <span class="faint en">{r.en}</span>
          </span>
          <span class="meter" title="How well you know it">
            <span class="mfill" style:width="{Math.round(r.r * 100)}%" style:background={color(r.r)}></span>
          </span>
        </button>
      </li>
    {/each}
  </ul>
</div>

<style>
  .head {
    margin-bottom: 14px;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 14px;
    height: 50px;
    border-radius: 16px;
    background: var(--glass);
    border: 1px solid var(--line);
    color: var(--text-3);
  }
  .search input {
    flex: 1;
    background: none;
    border: 0;
    outline: none;
    font-size: 16px;
    color: var(--text);
  }
  .chips {
    display: flex;
    gap: 6px;
    margin: 12px 0;
    overflow-x: auto;
    align-items: center;
  }
  .sort {
    background: var(--glass);
    border: 1px solid var(--line);
    border-radius: 999px;
    height: 30px;
    padding: 0 10px;
    font-size: 13px;
    color: var(--text-2);
  }
  .empty {
    display: grid;
    place-items: center;
    gap: 10px;
    text-align: center;
    color: var(--text-2);
    padding: 28px;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .row-btn {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    border-radius: 16px;
    background: var(--glass);
    border: 1px solid var(--line);
    text-align: left;
  }
  .rank {
    width: 46px;
    font-size: 12px;
    color: var(--text-3);
  }
  .txt {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    line-height: 1.25;
  }
  .w {
    font-size: 17px;
    font-weight: 600;
  }
  .en {
    font-size: 13.5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .meter {
    width: 54px;
    height: 6px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
  }
  .mfill {
    display: block;
    height: 100%;
    border-radius: 3px;
  }
</style>
