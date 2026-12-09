<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import TopBar from '../ui/TopBar.svelte';
  import Icon from '../ui/Icon.svelte';
  import Exercise from '../ui/Exercise.svelte';
  import WordCard from '../ui/WordCard.svelte';
  import Burst from '../ui/Burst.svelte';
  import { app, caps, data, refreshDue } from '../lib/app.svelte';
  import { router } from '../lib/router.svelte';
  import { settings } from '../lib/settings.svelte';
  import { markTrainingDone, recordReview, todayQueue } from '../lib/srs/session';
  import { nextMode, type CardRow } from '../lib/srs/queue';
  import { previewIntervals } from '../lib/srs/scheduler';
  import { pickSentence } from '../lib/srs/grammar';
  import { wordItem } from '../lib/content/templates';
  import { displayAnswer } from '../lib/check/variants';
  import { doneLevelNumber } from '../lib/progress';
  import { formatMinutes, nextDayStart } from '../lib/dates';
  import { feedback } from '../lib/feedback';
  import type { ExerciseItem, Word } from '../lib/content/types';
  import type { ExerciseResult } from '../lib/exercise';
  import type { Grade } from '../lib/types';

  let { quick = false }: { quick?: boolean } = $props();

  type Phase = 'loading' | 'card' | 'waiting' | 'leech' | 'done' | 'empty';
  let phase = $state<Phase>('loading');
  let queue: CardRow[] = [];
  let idx = $state(0);
  // Raw state: cards go into IndexedDB, which can't store reactive proxies.
  let later = $state.raw<CardRow[]>([]);
  let current = $state.raw<CardRow | null>(null);
  let item = $state.raw<ExerciseItem | null>(null);
  let sentenceId: string | undefined;
  let intervals = $state<Record<Grade, string>>({ 1: '', 2: '', 3: '', 4: '' });
  let total = $state(0);
  let reviewed = $state(0);
  let passed = $state(0);
  let sessionMs = $state(0);
  let leechWord = $state.raw<Word | null>(null);
  let waitUntil = $state(0);
  let nowTick = $state(Date.now());
  let showBurst = $state(false);
  let timer: ReturnType<typeof setInterval> | undefined;

  const doneLevel = data.catalog ? doneLevelNumber(data.catalog, app.levels) : 0;

  onMount(async () => {
    app.sessionActive = true;
    const all = await todayQueue();
    queue = settings.hideVulgar ? all.filter((c) => c.kind !== 'word' || data.lexicon.get(c.itemId)?.register !== 'vulgar') : all;
    total = queue.length;
    if (!total) phase = 'empty';
    else advance();
    timer = setInterval(() => {
      nowTick = Date.now();
      if (phase === 'waiting' && later.length && later[0].due <= nowTick) advance();
    }, 1000);
  });

  onDestroy(() => {
    clearInterval(timer);
    app.sessionActive = false;
    void refreshDue();
  });

  function buildItem(card: CardRow): ExerciseItem | null {
    const c = caps();
    const mode = nextMode(card, c);
    sentenceId = undefined;
    if (card.kind === 'word') {
      const w = data.lexicon.get(card.itemId);
      return w ? { ...wordItem(w, mode), id: card.id } : null;
    }
    if (card.kind === 'grammar') {
      const p = data.patterns[card.itemId];
      if (!p) return null;
      // The card's own level counts as known: its lesson is taught even if its practice isn't passed yet.
      const lvl = data.catalog?.levels.find((l) => l.id === card.levelId)?.n ?? 0;
      const s = pickSentence(p.sentences, { doneLevel: Math.max(doneLevel, lvl, 1), recent: card.recent });
      if (!s) return null;
      sentenceId = s.id;
      return {
        id: `${card.id}:${s.id}`,
        mode,
        kind: 'sentence',
        promptEn: s.en,
        promptSv: displayAnswer(s.sv),
        sv: [s.sv, ...(s.accept ?? [])],
        en: s.en,
        cue: `*${p.title}*`,
        focus: s.focus,
        patternId: p.id,
      };
    }
    const s = data.sounds[card.itemId];
    if (!s?.words.length) return null;
    const word = s.words[card.fsrs.reps % s.words.length];
    return {
      id: card.id,
      mode: c.asr ? 'speak' : 'listen',
      kind: 'sound',
      speakAloud: true,
      promptSv: word,
      sv: [word],
      en: s.title,
      note: s.hint,
      soundId: s.id,
    };
  }

  function show(card: CardRow) {
    const it = buildItem(card);
    if (!it) {
      advance();
      return;
    }
    current = card;
    item = it;
    intervals = previewIntervals(card.fsrs, Date.now());
    phase = 'card';
  }

  function advance() {
    if (quick && sessionMs >= 5 * 60_000) return finish(false);
    if (idx < queue.length) return show(queue[idx++]);
    if (later.length) {
      later = [...later].sort((a, b) => a.due - b.due);
      if (later[0].due <= Date.now()) {
        const [next, ...rest] = later;
        later = rest;
        return show(next);
      }
      waitUntil = later[0].due;
      phase = 'waiting';
      return;
    }
    finish(true);
  }

  async function onResult(r: ExerciseResult) {
    if (!current || !r.grade) return;
    const card = current;
    const updated = await recordReview(card, r.grade, {
      mode: r.mode,
      verdict: r.verdict,
      reason: r.reason,
      overridden: r.overridden,
      answer: r.answer,
      activeMs: r.activeMs,
      sentenceId,
    });
    reviewed += 1;
    if (r.grade > 1) passed += 1;
    sessionMs += r.activeMs;
    const now = Date.now();
    if ((updated.fsrs.state === 1 || updated.fsrs.state === 3) && updated.due < nextDayStart(now)) later = [...later, updated];
    if (updated.leech && !card.leech && card.kind === 'word') {
      leechWord = data.lexicon.get(card.itemId) ?? null;
      if (leechWord) {
        phase = 'leech';
        return;
      }
    }
    advance();
  }

  async function finish(complete: boolean) {
    phase = 'done';
    item = null;
    if (complete) {
      await markTrainingDone();
      showBurst = true;
      feedback('done');
      setTimeout(() => (showBurst = false), 1600);
    }
    void refreshDue();
  }

  const left = $derived(Math.max(0, total - idx) + later.length + (phase === 'card' ? 1 : 0));
  const progress = $derived(total ? Math.min(1, reviewed / (reviewed + left)) : 0);
  const waitSecs = $derived(Math.max(0, Math.ceil((waitUntil - nowTick) / 1000)));
</script>

<div class="screen full">
  <TopBar icon="x" title={quick ? 'Quick training · 5 min' : 'Daily training'} onback={() => router.back('/')}>
    {#snippet right()}
      {#if phase === 'card' || phase === 'waiting'}<span class="chip num">{left} left</span>{/if}
    {/snippet}
  </TopBar>
  <div class="bar"><div class="fill" style:width="{Math.round(progress * 100)}%"></div></div>

  {#if phase === 'loading'}
    <div class="grow center muted">Loading…</div>
  {:else if phase === 'empty'}
    <div class="grow center stack enter" style="--gap:14px">
      <div class="medal"><Icon name="check" size={40} stroke={2.6} /></div>
      <h1>Nothing due right now</h1>
      <p class="muted">Finish levels to get new cards. Reviews come back when they’re due.</p>
      <button class="btn btn-glass" onclick={() => router.go('/', true)}>Back to the path</button>
    </div>
  {:else if phase === 'card' && item}
    {#key item.id + reviewed}
      <div class="grow stage" in:fly={{ x: 40, duration: 260 }}>
        <Exercise {item} context="review" {intervals} kind="review" levelId={current?.levelId} onresult={onResult} />
      </div>
    {/key}
  {:else if phase === 'waiting'}
    <div class="grow center stack enter" style="--gap:14px">
      <Icon name="clock" size={44} />
      <h2>{later.length} card{later.length > 1 ? 's' : ''} coming back</h2>
      <p class="muted">The next one returns in <span class="num">{Math.floor(waitSecs / 60)}:{String(waitSecs % 60).padStart(2, '0')}</span>.</p>
      <button class="btn btn-glass" onclick={() => finish(true)}>Finish for now</button>
    </div>
  {:else if phase === 'leech' && leechWord}
    <div class="grow stage enter">
      <div class="leech">
        <Icon name="info" size={20} />
        <span>This one keeps slipping away. Take a fresh look at its memory hook.</span>
      </div>
      <WordCard word={leechWord} />
      <button class="btn btn-primary btn-block" onclick={() => { leechWord = null; advance(); }}>Got it <Icon name="arrowRight" size={18} /></button>
    </div>
  {:else if phase === 'done'}
    {#if showBurst}<Burst />{/if}
    <div class="grow center stack enter" style="--gap:14px">
      <div class="medal"><Icon name="trophy" size={42} stroke={2.2} /></div>
      <h1>{left === 0 ? 'Training done!' : 'Nice session'}</h1>
      <div class="sum">
        <div><div class="num big">{reviewed}</div><div class="tiny muted">cards</div></div>
        <div><div class="num big">{reviewed ? Math.round((passed / reviewed) * 100) : 0}%</div><div class="tiny muted">remembered</div></div>
        {#if sessionMs < 60_000}
          <div><div class="num big">{Math.round(sessionMs / 1000)}</div><div class="tiny muted">seconds</div></div>
        {:else}
          <div><div class="num big">{Math.round(sessionMs / 60_000)}</div><div class="tiny muted">minutes</div></div>
        {/if}
      </div>
      <p class="muted small">Real study time this session: {formatMinutes(sessionMs)}.</p>
      <button class="btn btn-primary" onclick={() => router.go('/', true)}>Back to the path</button>
    </div>
  {/if}
</div>

<style>
  .grow {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  .center {
    align-items: center;
    justify-content: center;
    text-align: center;
  }
  .stage {
    gap: 16px;
  }
  .bar {
    height: 6px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.07);
    overflow: hidden;
    margin: -4px 0 18px;
  }
  .fill {
    height: 100%;
    background: linear-gradient(90deg, var(--teal), var(--violet));
    box-shadow: 0 0 12px rgba(61, 219, 176, 0.6);
    transition: width 0.45s var(--ease-out);
  }
  .medal {
    width: 92px;
    height: 92px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: var(--teal-ink);
    background: radial-gradient(circle at 35% 30%, #a8ffe6, var(--teal) 60%, #1a9c7a);
    box-shadow: 0 0 50px rgba(61, 219, 176, 0.5);
  }
  .sum {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
    width: 100%;
    max-width: 380px;
    padding: 16px;
    border-radius: 22px;
    background: var(--glass);
    border: 1px solid var(--line);
  }
  .big {
    font-size: 30px;
    font-weight: 600;
  }
  .leech {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    padding: 12px 14px;
    border-radius: 16px;
    background: rgba(255, 184, 107, 0.1);
    border: 1px solid rgba(255, 184, 107, 0.3);
    color: var(--amber);
    font-size: 15px;
  }
</style>
