<script lang="ts">
  import { onMount } from 'svelte';
  import Ring from '../ui/Ring.svelte';
  import Icon from '../ui/Icon.svelte';
  import Bars from '../ui/Bars.svelte';
  import { computeStats, type StatsSnapshot } from '../lib/stats/aggregate';
  import { app, data } from '../lib/app.svelte';
  import { settings } from '../lib/settings.svelte';
  import { formatMinutes } from '../lib/dates';
  import { router } from '../lib/router.svelte';
  import type { Mode, TimeKind } from '../lib/types';

  let s = $state<StatsSnapshot | null>(null);
  let range = $state<7 | 30 | 90>(30);

  onMount(async () => {
    if (!data.catalog) return;
    s = await computeStats({
      lexicon: data.lexicon,
      catalog: data.catalog,
      levels: app.levels,
      goalMin: settings.dailyGoalMin,
      firstUseAt: settings.firstUseAt,
    });
  });

  const pct = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)}%`);
  const mins = (ms: number) => Math.round(ms / 60_000);
  const WD = ['sö', 'må', 'ti', 'on', 'to', 'fr', 'lö'];

  const slice = $derived(s ? s.series.slice(-range) : []);
  const labels = $derived(
    slice.map((p, i) => {
      const d = new Date(`${p.day}T12:00:00`);
      if (range === 7) return WD[d.getDay()];
      if (range === 30) return i % 5 === 4 ? String(d.getDate()) : '';
      return d.getDate() === 1 ? new Intl.DateTimeFormat('sv-SE', { month: 'short' }).format(d) : '';
    }),
  );

  function heatColor(ms: number, future: boolean): string {
    if (future) return 'transparent';
    const m = ms / 60_000;
    if (m <= 0) return 'rgba(255,255,255,0.05)';
    if (m < 5) return 'rgba(61,219,176,0.22)';
    if (m < 15) return 'rgba(61,219,176,0.45)';
    if (m < 30) return 'rgba(61,219,176,0.72)';
    return '#3DDBB0';
  }

  const KIND_LABEL: Record<TimeKind, string> = {
    teach: 'Lessons',
    practice: 'Practice',
    review: 'Daily training',
    pron: 'Pronunciation',
    browse: 'Browsing',
  };
  const MODE_LABEL: Record<Mode, string> = { speak: 'Speaking', listen: 'Listening', read: 'Reading', type: 'Typing' };
  const MODE_ICON: Record<Mode, string> = { speak: 'mic', listen: 'speaker', read: 'eye', type: 'keyboard' };

  const kindRows = $derived.by(() => {
    if (!s) return [];
    const entries = Object.entries(s.byKind) as [TimeKind, number][];
    const max = Math.max(1, ...entries.map(([, v]) => v));
    return entries.sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, label: KIND_LABEL[k] ?? k, v, w: v / max }));
  });
</script>

<div class="screen">
  <header class="head"><h1>Stats</h1></header>

  {#if !s}
    <div class="muted">Crunching your numbers…</div>
  {:else}
    <section class="glass card today enter">
      <Ring value={s.today.ms / s.today.goalMs} size={104} stroke={10}>
        <div><div class="num big">{mins(s.today.ms)}</div><div class="tiny faint">min today</div></div>
      </Ring>
      <div class="kgrid">
        <div><div class="num v">{s.streak.current}</div><div class="tiny faint">day streak</div></div>
        <div><div class="num v">{s.today.reviews}</div><div class="tiny faint">reviews today</div></div>
        <div><div class="num v">{pct(s.today.passRate)}</div><div class="tiny faint">remembered</div></div>
        <div><div class="num v">{s.today.newWords}</div><div class="tiny faint">new words</div></div>
      </div>
    </section>

    <section class="glass card">
      <div class="sechead">
        <h3>Study time</h3>
        <div class="seg">
          {#each [7, 30, 90] as r (r)}
            <button class:on={range === r} onclick={() => (range = r as 7 | 30 | 90)}>{r}d</button>
          {/each}
        </div>
      </div>
      <div class="kpis">
        <div><div class="num v">{formatMinutes(s.last7Ms)}</div><div class="tiny faint">last 7 days</div></div>
        <div><div class="num v">{formatMinutes(s.last30Ms)}</div><div class="tiny faint">last 30 days</div></div>
        <div><div class="num v">{formatMinutes(s.totalMs)}</div><div class="tiny faint">in total</div></div>
      </div>
      <Bars
        values={slice.map((p) => mins(p.lessons))}
        stack={slice.map((p) => mins(p.review))}
        {labels}
        height={130}
        color="var(--teal)"
        color2="var(--violet)"
        highlightLast
        format={(v) => `${Math.round(v)} min`}
      />
      <div class="legend"><span><i style="background:var(--teal)"></i>Lessons</span><span><i style="background:var(--violet)"></i>Daily training</span></div>
      <p class="tiny faint">Only real learning counts: time between your taps, typing and speaking. Idle stretches and time with the app in the background are left out.</p>
    </section>

    <section class="glass card">
      <div class="sechead"><h3>Streak</h3><div class="chip"><Icon name="flame" size={15} /> best {s.streak.best}</div></div>
      <div class="heat" role="img" aria-label="Study calendar of the last 26 weeks">
        {#each s.heat as col, ci (ci)}
          <div class="hcol">
            {#each col as cell (cell.day)}
              <span class="hcell" style:background={heatColor(cell.ms, cell.future)} title={`${cell.day}: ${mins(cell.ms)} min`}></span>
            {/each}
          </div>
        {/each}
      </div>
      <p class="tiny faint">A day counts with at least 5 minutes of study or finished daily training. Days studied: {s.activeDays}.</p>
    </section>

    <section class="glass card">
      <h3>Vocabulary</h3>
      <div class="kpis">
        <div><div class="num v">{s.words.known}</div><div class="tiny faint">words you know (estimate)</div></div>
        <div><div class="num v">{s.words.introduced}</div><div class="tiny faint">learned of 3000</div></div>
        <div><div class="num v">{Math.round(s.words.coverage * 100)}%</div><div class="tiny faint">of spoken Swedish</div></div>
      </div>
      <div class="progress3" aria-label="Card maturity">
        {#if s.cards.total}
          <span style:flex={s.cards.learning} class="p-learn"></span>
          <span style:flex={s.cards.young} class="p-young"></span>
          <span style:flex={s.cards.mature} class="p-mature"></span>
        {/if}
      </div>
      <div class="legend">
        <span><i class="p-learn"></i>Learning {s.cards.learning}</span>
        <span><i class="p-young"></i>Young {s.cards.young}</span>
        <span><i class="p-mature"></i>Strong {s.cards.mature}</span>
      </div>
      <p class="tiny faint">“Of spoken Swedish” is the share of everyday spoken text (film and TV subtitles) made up of words you currently remember.</p>
    </section>

    <section class="glass card">
      <h3>Memory</h3>
      <div class="kpis">
        <div><div class="num v">{pct(s.retention.overall)}</div><div class="tiny faint">remembered (30 days)</div></div>
        <div><div class="num v">{Math.round(settings.retention * 100)}%</div><div class="tiny faint">target</div></div>
        <div><div class="num v">{s.secondsPerCard ? `${Math.round(s.secondsPerCard)} s` : '–'}</div><div class="tiny faint">per card</div></div>
      </div>
      <div class="modes">
        {#each Object.entries(s.retention.byMode) as [m, r] (m)}
          <div class="mrow">
            <span class="mname"><Icon name={MODE_ICON[m as Mode]} size={16} /> {MODE_LABEL[m as Mode]}</span>
            <span class="mbar"><span style:width="{(r.rate ?? 0) * 100}%"></span></span>
            <span class="num mval">{pct(r.rate)}</span>
          </div>
        {/each}
      </div>
      <div class="label">Reviews due in the next 30 days</div>
      <Bars values={s.forecast} height={70} color="var(--sky)" format={(v) => `${v} cards`} />
    </section>

    <section class="glass card">
      <h3>Speaking</h3>
      <div class="kpis">
        <div><div class="num v">{pct(s.speech.passRate)}</div><div class="tiny faint">understood first time</div></div>
        <div><div class="num v">{pct(s.gender.rate)}</div><div class="tiny faint">en/ett right</div></div>
        <div><div class="num v">{s.speech.attempts}</div><div class="tiny faint">attempts (30 days)</div></div>
      </div>
      {#if s.speech.misheard.length}
        <div class="label">Often misheard by the recognizer</div>
        <ul class="plain">
          {#each s.speech.misheard as m (m.expected + m.heard)}
            <li><span class="sv">{m.expected}</span> <span class="faint">heard as</span> “{m.heard}” <span class="faint">×{m.n}</span></li>
          {/each}
        </ul>
      {/if}
    </section>

    <section class="glass card">
      <h3>Habits</h3>
      <div class="label">Time of day</div>
      <Bars values={s.hours.map((h) => mins(h))} labels={s.hours.map((_, i) => (i % 6 === 0 ? `${i}` : ''))} height={70} color="var(--violet)" format={(v) => `${v} min`} />
      <div class="label" style="margin-top:6px">Where your time goes</div>
      <div class="modes">
        {#each kindRows as k (k.k)}
          <div class="mrow">
            <span class="mname">{k.label}</span>
            <span class="mbar"><span style:width="{k.w * 100}%" style:background="var(--teal)"></span></span>
            <span class="num mval">{formatMinutes(k.v)}</span>
          </div>
        {/each}
      </div>
    </section>

    <section class="glass card">
      <h3>Course</h3>
      <div class="kpis">
        <div><div class="num v">{s.levels.done}/{s.levels.total}</div><div class="tiny faint">levels done</div></div>
        <div><div class="num v">{s.levels.etaDays !== null ? `${s.levels.etaDays} d` : '–'}</div><div class="tiny faint">to finish at this pace</div></div>
      </div>
      <div class="course"><span style:width="{(s.levels.done / Math.max(1, s.levels.total)) * 100}%"></span></div>
      {#if s.hardest.length}
        <div class="label">Hardest words</div>
        <div class="hard">
          {#each s.hardest as h (h.wordId)}
            {@const w = data.lexicon.get(h.wordId)}
            {#if w}
              <button class="chip" onclick={() => router.go(`/words/${w.id}`)}><span class="sv">{w.display}</span> <span class="faint">×{h.lapses}</span></button>
            {/if}
          {/each}
        </div>
      {/if}
    </section>
  {/if}
</div>

<style>
  .head {
    margin-bottom: 14px;
  }
  .card {
    margin-bottom: 14px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .today {
    flex-direction: row;
    align-items: center;
    gap: 16px;
  }
  .big {
    font-size: 30px;
    font-weight: 600;
    line-height: 1;
  }
  .kgrid {
    flex: 1;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .v {
    font-size: 21px;
    font-weight: 600;
  }
  .sechead {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .seg {
    display: flex;
    padding: 3px;
    border-radius: 12px;
    background: var(--glass);
    border: 1px solid var(--line);
  }
  .seg button {
    padding: 4px 10px;
    border-radius: 9px;
    font-size: 13px;
    color: var(--text-3);
  }
  .seg button.on {
    background: var(--glass-3);
    color: var(--text);
  }
  .kpis {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
  }
  .legend {
    display: flex;
    gap: 14px;
    flex-wrap: wrap;
    font-size: 12.5px;
    color: var(--text-2);
  }
  .legend i {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 3px;
    margin-right: 6px;
    vertical-align: -1px;
  }
  .heat {
    display: flex;
    gap: 3px;
    justify-content: space-between;
  }
  .hcol {
    display: flex;
    flex-direction: column;
    gap: 3px;
    flex: 1;
  }
  .hcell {
    aspect-ratio: 1;
    border-radius: 3px;
  }
  .progress3 {
    display: flex;
    height: 12px;
    border-radius: 6px;
    overflow: hidden;
    background: rgba(255, 255, 255, 0.06);
  }
  .p-learn {
    background: var(--amber);
  }
  .p-young {
    background: var(--sky);
  }
  .p-mature {
    background: var(--teal);
  }
  .modes {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .mrow {
    display: grid;
    grid-template-columns: 130px 1fr 64px;
    align-items: center;
    gap: 10px;
    font-size: 14px;
  }
  .mname {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--text-2);
  }
  .mbar {
    height: 8px;
    border-radius: 4px;
    background: rgba(255, 255, 255, 0.07);
    overflow: hidden;
  }
  .mbar span {
    display: block;
    height: 100%;
    border-radius: 4px;
    background: linear-gradient(90deg, var(--teal), var(--violet));
  }
  .mval {
    text-align: right;
    font-size: 13.5px;
  }
  .plain {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 14.5px;
  }
  .course {
    height: 10px;
    border-radius: 5px;
    background: rgba(255, 255, 255, 0.07);
    overflow: hidden;
  }
  .course span {
    display: block;
    height: 100%;
    background: linear-gradient(90deg, var(--sky), var(--violet), var(--teal));
  }
  .hard {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
</style>
