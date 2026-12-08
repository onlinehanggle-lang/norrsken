<script lang="ts">
  import { onMount } from 'svelte';
  import Ring from '../ui/Ring.svelte';
  import Icon from '../ui/Icon.svelte';
  import Constellation from '../ui/Constellation.svelte';
  import { app, data, refreshDue } from '../lib/app.svelte';
  import { clock, live, refreshToday } from '../lib/time/clock.svelte';
  import { settings } from '../lib/settings.svelte';
  import { router } from '../lib/router.svelte';
  import { currentLevel } from '../lib/progress';
  import { applyUpdate } from '../lib/pwa';
  import { db } from '../lib/db/schema';
  import { addDays, dayKey } from '../lib/dates';
  import { STREAK_MIN_MS } from '../lib/stats/aggregate';

  let streak = $state(0);
  let now = $state(Date.now());

  onMount(() => {
    void refreshDue();
    void refreshToday();
    void computeStreak();
    const t = setInterval(() => (now = Date.now()), 10_000);
    return () => clearInterval(t);
  });

  async function computeStreak() {
    const rows = new Map((await db.dailyStats.toArray()).map((d) => [d.day, d]));
    const counts = (day: string) => {
      const d = rows.get(day);
      return !!d && (d.activeMs >= STREAK_MIN_MS || d.trainingDone === 1);
    };
    let day = dayKey();
    if (!counts(day)) day = addDays(day, -1);
    let n = 0;
    while (counts(day)) {
      n++;
      day = addDays(day, -1);
    }
    streak = n;
  }

  const minutes = $derived.by(() => {
    void now; // re-evaluate on the 10 s tick so the pending clock time shows up
    return Math.floor((live.todayMs + clock.pendingMs()) / 60_000);
  });
  const goal = $derived(settings.dailyGoalMin);
  const hour = new Date().getHours();
  const greeting = hour < 5 ? 'God natt' : hour < 10 ? 'God morgon' : hour < 17 ? 'God dag' : hour < 23 ? 'God kväll' : 'God natt';
  const dateSv = new Intl.DateTimeFormat('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const cur = $derived(data.catalog ? currentLevel(data.catalog, app.levels) : undefined);
  const curRow = $derived(cur ? app.levels[cur.id] : undefined);
  const hasProgress = $derived(Object.values(app.levels).some((l) => l.status === 'done' || l.status === 'taught'));
  const backupDue = $derived(hasProgress && Date.now() - (settings.lastBackupAt || settings.firstUseAt) > 7 * 86_400_000);
  const kindLabel: Record<string, string> = { pron: 'Pronunciation', grammar: 'Grammar', vocab: 'Vocabulary' };
</script>

<div class="screen">
  <header class="top">
    <div class="hello">
      <div class="muted small sv cap">{dateSv}</div>
      <h1 class="sv">{greeting}</h1>
    </div>
    <div class="row" style="--gap:8px">
      <div class="chip streak" title="Day streak"><Icon name="flame" size={16} /> <span class="num">{streak}</span></div>
      <button class="icon-btn" onclick={() => router.go('/settings')} aria-label="Settings"><Icon name="settings" /></button>
    </div>
  </header>

  {#if app.updateReady}
    <button class="banner update" onclick={() => applyUpdate()}>
      <Icon name="sparkle" size={18} /> New content is ready. Tap to update.
    </button>
  {/if}
  {#if backupDue}
    <button class="banner" onclick={() => router.go('/settings')}>
      <Icon name="shield" size={18} /> It’s been a week. Back up your progress.
    </button>
  {/if}

  <section class="hero glass blur enter">
    <Ring value={minutes / goal} size={128} stroke={12}>
      <div class="ringtxt">
        <div class="mins num">{minutes}</div>
        <div class="tiny muted">of {goal} min</div>
      </div>
    </Ring>
    <div class="train">
      <div class="label">Daily training</div>
      {#if app.dueCount > 0}
        <div class="due"><span class="num">{app.dueCount}</span> {app.dueCount === 1 ? 'card' : 'cards'} due</div>
        <div class="row" style="--gap:8px">
          <button class="btn btn-primary btn-sm grow" onclick={() => router.go('/train')}>Start <Icon name="arrowRight" size={17} /></button>
          <button class="btn btn-glass btn-sm" onclick={() => router.go('/train/quick')} title="Quick 5 minutes">5 min</button>
        </div>
      {:else}
        <div class="due done"><Icon name="check" size={20} stroke={2.6} /> All done</div>
        <div class="tiny muted">Finish levels to get new cards.</div>
      {/if}
    </div>
  </section>

  {#if cur && cur.ready}
    <button class="continue glass enter k-{cur.kind}" onclick={() => router.go(`/level/${cur.id}`)}>
      <div class="cbadge"><Icon name="star" size={20} fill stroke={1} /></div>
      <div class="ctext">
        <div class="tiny ckind">Level {cur.n} · {kindLabel[cur.kind]}</div>
        <div class="ctitle">{cur.title}</div>
        <div class="tiny muted">
          {curRow?.status === 'taught' ? 'Teaching done. Practice is next.' : cur.kind === 'vocab' ? `${cur.words.length} new words` : 'Start the lesson'}
        </div>
      </div>
      <Icon name="forward" size={22} />
    </button>
  {:else if cur && !cur.ready}
    <div class="continue glass soon">
      <div class="ctext">
        <div class="ctitle">You’ve caught up with the written levels</div>
        <div class="tiny muted">Level {cur.n} arrives with the next content batch. Keep up the daily training until then.</div>
      </div>
    </div>
  {/if}

  <h2 class="pathhead">Your path</h2>
  <Constellation />
</div>

<style>
  .top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 18px;
  }
  .cap::first-letter {
    text-transform: uppercase;
  }
  .hello h1 {
    font-size: 32px;
    background: linear-gradient(90deg, #ffffff, #c9d2ff);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .streak {
    color: var(--amber);
    height: 44px;
    padding: 0 14px;
    font-size: 16px;
  }
  .banner {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 14px;
    margin-bottom: 12px;
    border-radius: 16px;
    background: rgba(255, 214, 107, 0.09);
    border: 1px solid rgba(255, 214, 107, 0.3);
    color: var(--gold);
    font-size: 14.5px;
    text-align: left;
  }
  .banner.update {
    background: rgba(61, 219, 176, 0.1);
    border-color: rgba(61, 219, 176, 0.35);
    color: var(--teal);
  }
  .hero {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 18px;
    border-radius: 28px;
  }
  .ringtxt {
    line-height: 1.1;
  }
  .mins {
    font-size: 36px;
    font-weight: 600;
  }
  .train {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .due {
    font-family: var(--font-display);
    font-size: 21px;
    font-weight: 600;
  }
  .due.done {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--teal);
  }
  .grow {
    flex: 1;
  }
  .continue {
    width: 100%;
    margin-top: 14px;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 16px;
    border-radius: 24px;
    text-align: left;
    background: linear-gradient(90deg, rgba(255, 214, 107, 0.1), rgba(255, 255, 255, 0.04));
    border-color: rgba(255, 214, 107, 0.25);
  }
  .continue.soon {
    background: var(--glass);
    border-color: var(--line);
  }
  .cbadge {
    width: 48px;
    height: 48px;
    flex: none;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: radial-gradient(circle at 35% 30%, #fff8d6, var(--gold) 55%, #e9a93a);
    color: #3a2600;
    box-shadow: 0 0 24px rgba(255, 214, 107, 0.45);
  }
  .ctext {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .ckind {
    color: var(--gold);
    font-weight: 600;
  }
  .ctitle {
    font-family: var(--font-display);
    font-weight: 600;
    font-size: 18px;
  }
  .pathhead {
    margin: 28px 0 6px;
    font-size: 20px;
  }
</style>
