<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import TopBar from '../ui/TopBar.svelte';
  import Icon from '../ui/Icon.svelte';
  import TeachCard from '../ui/TeachCard.svelte';
  import WordCard from '../ui/WordCard.svelte';
  import Exercise from '../ui/Exercise.svelte';
  import Sheet from '../ui/Sheet.svelte';
  import Burst from '../ui/Burst.svelte';
  import { app, caps, data, refreshDue, refreshLevels } from '../lib/app.svelte';
  import { router } from '../lib/router.svelte';
  import { loadLevel, prefetchArt } from '../lib/content/loader';
  import { authoredPractice, vocabPractice, vocabTeach } from '../lib/content/templates';
  import type { ExerciseItem, LevelContent, TeachStep } from '../lib/content/types';
  import { finishPractice, finishTeach, PASS_MARK, testOut, TEST_OUT_MARK } from '../lib/progress';
  import { clock } from '../lib/time/clock.svelte';
  import { db, getMeta, setMeta } from '../lib/db/schema';
  import { bumpDaily } from '../lib/db/schema';
  import { dayKey, formatMinutes } from '../lib/dates';
  import { feedback } from '../lib/feedback';
  import type { ExerciseResult } from '../lib/exercise';
  import type { TimeKind } from '../lib/types';

  let { id, part }: { id: string; part: 'teach' | 'practice' | 'test' } = $props();

  const meta = data.catalog?.levels.find((l) => l.id === id);
  const isPron = meta?.kind === 'pron';
  const teachKind: TimeKind = isPron ? 'pron' : 'teach';
  const practiceKind: TimeKind = isPron ? 'pron' : 'practice';

  type Phase = 'loading' | 'teach' | 'teachDone' | 'practice' | 'results' | 'error';
  let phase = $state<Phase>('loading');
  let errorText = $state('');
  let content: LevelContent | null = null;

  // teach
  let steps = $state<TeachStep[]>([]);
  let stepIdx = $state(0);
  let mini = $state<ExerciseItem[]>([]);
  let miniIdx = $state(0);
  let newWords = $state(0);

  // practice / test
  let queue = $state<ExerciseItem[]>([]);
  let qIdx = $state(0);
  let unique = $state(0);
  let answered = $state(0);
  const firstTry = new Map<string, boolean>();
  let score = $state(0);
  let passed = $state(false);
  let activeMs = $state(0);
  let showBurst = $state(false);

  const misses: Record<string, number> = {};
  let leaveResolve = $state<((ok: boolean) => void) | null>(null);
  let leaveOpen = $state(false);
  let alive = true;

  const words = meta ? meta.words.map((w) => data.lexicon.get(w)).filter((w) => !!w) : [];
  const nextMeta = meta && data.catalog ? data.catalog.levels[data.catalog.levels.findIndex((l) => l.id === meta.id) + 1] : undefined;

  function baseId(itemId: string): string {
    return itemId.replace(/:r\d+$/, '');
  }

  onMount(async () => {
    if (!meta) {
      phase = 'error';
      errorText = 'Level not found.';
      return;
    }
    try {
      content = await loadLevel(meta);
    } catch (e) {
      phase = 'error';
      errorText = 'This level couldn’t be loaded. Check your connection and try again.';
      return;
    }
    const saved = part === 'teach' ? await getMeta<TeachSave | null>(TEACH_KEY, null).catch(() => null) : null;
    // Left while loading: onDestroy already ran, and a guard set now would block every later navigation.
    if (!alive) return;
    void prefetchArt(words.map((w) => w.art).filter((a): a is string => !!a));
    app.sessionActive = true;
    router.setGuard(
      () =>
        new Promise<boolean>((resolve) => {
          if (phase === 'results' || phase === 'teachDone' || phase === 'error') return resolve(true);
          leaveResolve = resolve;
          leaveOpen = true;
        }),
    );
    if (part === 'teach') startTeach(saved);
    else startPractice();
  });

  onDestroy(() => {
    alive = false;
    clock.end();
    router.setGuard(null);
    app.sessionActive = false;
  });

  function answerLeave(ok: boolean) {
    leaveOpen = false;
    leaveResolve?.(ok);
    leaveResolve = null;
  }

  // ---------------- teach ----------------
  // The place in the teach part is saved as the learner moves on: Android may discard the page
  // in the background, and the reload should continue the lesson instead of starting it over.
  const TEACH_KEY = 'teachProgress';
  interface TeachSave {
    levelId: string;
    sig: string;
    stepIdx: number;
    miniIdx: number;
    /** The Quick check in progress, saved as is: vocab ones are reshuffled on every start and grow retries. */
    mini: ExerciseItem[];
    misses: Record<string, number>;
  }
  let teachSig = '';

  function startTeach(saved: TeachSave | null) {
    if (!content || !meta) return;
    // Reloaded on "Lesson done!" (see completeTeach).
    if (history.state?.teachDone === id) {
      phase = 'teachDone';
      return;
    }
    const c = caps();
    // Like authoredPractice: no speaking/listening items when they're off, and no Quick check left empty.
    steps =
      meta.kind === 'vocab'
        ? vocabTeach(words, c)
        : content.teach.flatMap((s): TeachStep[] => {
            if (s.k !== 'practice') return [s];
            const items = s.items.filter((i) => !(i.mode === 'speak' && !c.asr) && !(i.mode === 'listen' && !c.tts));
            return items.length ? [{ ...s, items }] : [];
          });
    if (meta.kind !== 'vocab' && meta.words.length) {
      // Grammar/pron lessons that introduce words: insert word cards where the content asks, else up front.
      const hasWordSteps = steps.some((s) => s.k === 'word');
      if (!hasWordSteps) steps = [...meta.words.map((w) => ({ k: 'word' as const, id: w })), ...steps];
    }
    // Step kinds and word ids only: the order inside vocab Quick checks is random.
    teachSig = steps.map((s) => (s.k === 'word' ? s.id : s.k)).join(' ');
    stepIdx = 0;
    phase = 'teach';
    if (saved?.levelId === id && saved.sig === teachSig && saved.stepIdx < steps.length) {
      stepIdx = saved.stepIdx;
      Object.assign(misses, saved.misses);
      if (steps[stepIdx].k === 'practice' && saved.miniIdx < saved.mini.length) {
        mini = saved.mini;
        miniIdx = saved.miniIdx;
        return;
      }
    }
    enterStep();
  }

  function saveTeach() {
    const save: TeachSave = {
      levelId: id,
      sig: teachSig,
      stepIdx,
      miniIdx,
      mini: steps[stepIdx]?.k === 'practice' ? $state.snapshot(mini) : [],
      misses: { ...misses },
    };
    void setMeta(TEACH_KEY, save);
  }

  function wordsIn(step: TeachStep): number {
    const text = JSON.stringify(step);
    return Math.max(20, Math.round(text.split(/\s+/).length * 0.7));
  }

  function enterStep() {
    const s = steps[stepIdx];
    if (!s) return void completeTeach();
    if (s.k === 'practice') {
      mini = s.items;
      miniIdx = 0;
    } else {
      clock.start('explain', { kind: teachKind, levelId: id, words: s.k === 'word' ? 45 : wordsIn(s) });
    }
    saveTeach();
  }

  function nextStep() {
    clock.end();
    stepIdx += 1;
    enterStep();
  }

  async function logAttempt(item: ExerciseItem, r: ExerciseResult, isFirst: boolean, p: 'teach' | 'practice' | 'test') {
    const now = Date.now();
    await db.attempts.add({
      levelId: id,
      part: p,
      ts: now,
      day: dayKey(now),
      itemId: baseId(item.id),
      mode: r.mode,
      correct: r.correct ? 1 : 0,
      firstTry: isFirst ? 1 : 0,
      verdict: r.verdict,
      reason: r.reason,
      wordId: item.wordId,
    });
    await bumpDaily(dayKey(now), (d) => {
      d.lessonItems += 1;
      if (r.correct) d.lessonRight += 1;
    });
  }

  function countMiss(item: ExerciseItem) {
    const key = item.wordId ?? item.patternId ?? item.soundId;
    if (key) misses[key] = (misses[key] ?? 0) + 1;
  }

  function onMiniResult(r: ExerciseResult) {
    const item = mini[miniIdx];
    const isFirst = !/:r\d+$/.test(item.id);
    void logAttempt(item, r, isFirst, 'teach');
    activeMs += r.activeMs;
    if (!r.correct) {
      countMiss(item);
      if (isFirst) mini = [...mini, { ...item, id: `${item.id}:r1` }];
    }
    if (miniIdx + 1 < mini.length) {
      miniIdx += 1;
      saveTeach();
    } else {
      stepIdx += 1;
      enterStep();
    }
  }

  async function completeTeach() {
    if (!meta || !content) return;
    clock.end();
    newWords = await finishTeach(meta, content, misses);
    // The URL still says /teach. Marking this history entry brings a reload here back to "Lesson done!",
    // while a later visit to the lesson gets a new entry and starts it normally.
    if (alive) history.replaceState({ teachDone: id }, '');
    void db.meta.delete(TEACH_KEY);
    await Promise.all([refreshLevels(), refreshDue()]);
    phase = 'teachDone';
    feedback('done');
  }

  // ---------------- practice / test ----------------
  function startPractice() {
    if (!content || !meta) return;
    const items = meta.kind === 'vocab' ? vocabPractice(words, caps()) : authoredPractice(content.practice, caps());
    queue = items.length ? items : vocabPractice(words, caps());
    unique = queue.length;
    answered = 0;
    qIdx = 0;
    firstTry.clear();
    phase = 'practice';
  }

  function onPracticeResult(r: ExerciseResult) {
    const item = queue[qIdx];
    const base = baseId(item.id);
    const isFirst = !firstTry.has(base);
    void logAttempt(item, r, isFirst, part === 'test' ? 'test' : 'practice');
    activeMs += r.activeMs;
    if (isFirst) {
      firstTry.set(base, r.correct);
      answered += 1;
    }
    if (!r.correct) {
      countMiss(item);
      // Bring it back a few items later (once more if missed again).
      const retries = Number(item.id.match(/:r(\d+)$/)?.[1] ?? 0);
      if (retries < 2) {
        const copy = { ...item, id: `${base}:r${retries + 1}` };
        const at = Math.min(queue.length, qIdx + 4);
        queue = [...queue.slice(0, at), copy, ...queue.slice(at)];
      }
    }
    if (qIdx + 1 < queue.length) qIdx += 1;
    else void finishRound();
  }

  async function finishRound() {
    if (!meta || !data.catalog || !content) return;
    const right = [...firstTry.values()].filter(Boolean).length;
    score = unique ? right / unique : 0;
    if (part === 'test') passed = await testOut(meta, content, data.catalog, score);
    else passed = await finishPractice(meta, data.catalog, score);
    await Promise.all([refreshLevels(), refreshDue()]);
    phase = 'results';
    if (passed) {
      showBurst = true;
      feedback('done');
      setTimeout(() => (showBurst = false), 1600);
    }
  }

  const progress = $derived(
    phase === 'teach'
      ? (stepIdx + (steps[stepIdx]?.k === 'practice' && mini.length ? miniIdx / mini.length : 0)) / Math.max(1, steps.length)
      : phase === 'practice'
        ? answered / Math.max(1, unique)
        : 1,
  );
  const step = $derived(steps[stepIdx]);
  const kindClass = meta ? `k-${meta.kind}` : '';
</script>

<div class="screen full lesson {kindClass}">
  <TopBar icon="x" title={meta ? `Level ${meta.n} · ${part === 'teach' ? 'Lesson' : part === 'test' ? 'Test out' : 'Practice'}` : ''} onback={() => router.back(`/level/${id}`)}>
    {#snippet right()}
      {#if phase === 'practice'}<span class="chip num">{answered}/{unique}</span>{/if}
    {/snippet}
  </TopBar>
  <div class="bar"><div class="fill" style:width="{Math.round(progress * 100)}%"></div></div>

  {#if phase === 'loading'}
    <div class="center grow"><div class="muted">Loading…</div></div>
  {:else if phase === 'error'}
    <div class="center grow stack"><p class="muted">{errorText}</p><button class="btn btn-glass" onclick={() => router.back('/')}>Back</button></div>
  {:else if phase === 'teach' && step}
    {#key `${stepIdx}:${miniIdx}:${mini[miniIdx]?.id ?? ''}`}
      <div class="stage grow" in:fly={{ x: 40, duration: 280 }}>
        {#if step.k === 'word'}
          {@const w = data.lexicon.get(step.id)}
          {#if w}<WordCard word={w} />{/if}
          <button class="btn btn-primary btn-block next" onclick={nextStep}>Next <Icon name="arrowRight" size={18} /></button>
        {:else if step.k === 'practice'}
          <div class="minihead label">{step.title ?? 'Quick check'} · {miniIdx + 1}/{mini.length}</div>
          <Exercise item={mini[miniIdx]} context="lesson" kind={teachKind} levelId={id} onresult={onMiniResult} />
        {:else}
          <TeachCard {step} />
          <button class="btn btn-primary btn-block next" onclick={nextStep}>
            {stepIdx + 1 < steps.length ? 'Continue' : 'Finish lesson'} <Icon name="arrowRight" size={18} />
          </button>
        {/if}
      </div>
    {/key}
  {:else if phase === 'teachDone'}
    <div class="done grow enter">
      <div class="medal pop"><Icon name="sparkle" size={44} stroke={2.2} /></div>
      <h1>Lesson done!</h1>
      <p class="muted">
        {#if newWords}{newWords} new words joined your daily training.{:else}Its cards joined your daily training.{/if}
        Now lock it in with the practice round: you need {Math.round(PASS_MARK * 100)}% to unlock the next level.
      </p>
      <div class="stack" style="--gap:10px; width:100%">
        <!-- Its own URL, so a reload during practice comes back to practice. -->
        <button class="btn btn-primary btn-block" onclick={() => router.go(`/level/${id}/practice`, true)}>Start practice <Icon name="arrowRight" size={18} /></button>
        <button class="btn btn-ghost btn-block" onclick={() => router.go('/', true)}>Later</button>
      </div>
    </div>
  {:else if phase === 'practice' && queue[qIdx]}
    {#key queue[qIdx].id}
      <div class="stage grow" in:fly={{ x: 40, duration: 280 }}>
        <Exercise item={queue[qIdx]} context="lesson" kind={practiceKind} levelId={id} onresult={onPracticeResult} />
      </div>
    {/key}
  {:else if phase === 'results'}
    {#if showBurst}<Burst />{/if}
    <div class="done grow enter">
      <div class="score num" class:pass={passed}>{Math.round(score * 100)}%</div>
      {#if passed}
        <h1>{part === 'test' ? 'Tested out!' : 'Level complete!'}</h1>
        <p class="muted">Right on the first try: {[...firstTry.values()].filter(Boolean).length} of {unique} · {formatMinutes(activeMs)} of real study time.</p>
        <div class="stack" style="--gap:10px; width:100%">
          {#if nextMeta?.ready}
            <button class="btn btn-primary btn-block" onclick={() => router.go(`/level/${nextMeta.id}`, true)}>Next: {nextMeta.title} <Icon name="arrowRight" size={18} /></button>
          {/if}
          <button class="btn btn-glass btn-block" onclick={() => router.go('/', true)}>Back to the path</button>
        </div>
      {:else}
        <h1>Almost there</h1>
        <p class="muted">
          {part === 'test'
            ? `Testing out needs ${Math.round(TEST_OUT_MARK * 100)}%. Take the lesson instead. It's quick when you know most of it.`
            : `You need ${Math.round(PASS_MARK * 100)}% to unlock the next level. The words you missed will come back.`}
        </p>
        <div class="stack" style="--gap:10px; width:100%">
          {#if part === 'test'}
            <button class="btn btn-primary btn-block" onclick={() => router.go(`/level/${id}/teach`, true)}>Take the lesson</button>
          {:else}
            <button class="btn btn-primary btn-block" onclick={startPractice}>Try again</button>
          {/if}
          <button class="btn btn-ghost btn-block" onclick={() => router.go('/', true)}>Back to the path</button>
        </div>
      {/if}
    </div>
  {/if}
</div>

<Sheet bind:open={leaveOpen} title="Leave this lesson?" onclose={() => answerLeave(false)}>
  <p class="muted">Answers you’ve given so far are kept, but this round won’t count until you finish it.</p>
  <div class="row" style="--gap:10px">
    <button class="btn btn-glass spacer" onclick={() => answerLeave(true)}>Leave</button>
    <button class="btn btn-primary spacer" onclick={() => answerLeave(false)}>Keep going</button>
  </div>
</Sheet>

<style>
  .lesson {
    gap: 0;
  }
  .grow {
    flex: 1;
    display: flex;
    flex-direction: column;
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
    border-radius: 3px;
    background: linear-gradient(90deg, var(--teal), var(--violet));
    box-shadow: 0 0 12px rgba(61, 219, 176, 0.6);
    transition: width 0.45s var(--ease-out);
  }
  .k-pron .fill {
    background: linear-gradient(90deg, var(--sky), var(--violet));
  }
  .stage {
    gap: 16px;
  }
  .next {
    margin-top: auto;
    position: sticky;
    bottom: calc(var(--safe-bottom) + 14px);
    z-index: 5;
    box-shadow:
      0 -18px 30px -6px rgba(7, 11, 28, 0.85),
      0 10px 30px -10px rgba(61, 219, 176, 0.65);
  }
  .minihead {
    color: var(--gold);
  }
  .done {
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 16px;
    padding: 20px 4px;
  }
  .medal {
    width: 96px;
    height: 96px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: var(--teal-ink);
    background: radial-gradient(circle at 35% 30%, #a8ffe6, var(--teal) 60%, #1a9c7a);
    box-shadow: 0 0 50px rgba(61, 219, 176, 0.55);
  }
  .score {
    font-size: 72px;
    font-weight: 700;
    color: var(--amber);
    letter-spacing: -0.03em;
  }
  .score.pass {
    background: linear-gradient(90deg, var(--teal), var(--violet));
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
</style>
