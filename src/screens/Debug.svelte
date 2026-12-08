<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import TopBar from '../ui/TopBar.svelte';
  import { router } from '../lib/router.svelte';
  import { setFakeRecognizer, type AsrResult } from '../lib/speech/asr';
  import { loadVoices } from '../lib/speech/tts';
  import { clock, live } from '../lib/time/clock.svelte';
  import { db, type SpeechLogRow } from '../lib/db/schema';
  import { refreshDue } from '../lib/app.svelte';
  import { toast } from '../lib/toast.svelte';

  let fakeOn = $state(false);
  let fakeText = $state('hej');
  let fakeError = $state<'' | 'no-speech' | 'network' | 'not-allowed'>('');
  let voices = $state<SpeechSynthesisVoice[]>([]);
  let log = $state<SpeechLogRow[]>([]);
  let pending = $state(0);
  let resetStep = $state(0);
  let timer: ReturnType<typeof setInterval>;

  onMount(async () => {
    voices = await loadVoices();
    log = await db.speechLog.orderBy('ts').reverse().limit(20).toArray();
    timer = setInterval(() => (pending = clock.pendingMs()), 500);
  });
  onDestroy(() => clearInterval(timer));

  function applyFake() {
    if (!fakeOn) {
      setFakeRecognizer(null);
      return;
    }
    setFakeRecognizer(
      (opts) =>
        new Promise<AsrResult>((resolve) => {
          setTimeout(() => {
            if (fakeError) resolve({ ok: false, error: fakeError });
            else {
              opts.onInterim?.(fakeText);
              resolve({ ok: true, alternatives: fakeText.split('|').map((t) => ({ text: t.trim(), confidence: 0.9 })) });
            }
          }, 700);
        }),
    );
  }
  $effect(() => {
    void fakeOn;
    void fakeText;
    void fakeError;
    applyFake();
  });

  async function makeAllDue() {
    const now = Date.now();
    await db.cards.toCollection().modify((c) => {
      c.due = now - 1000;
      c.fsrs.due = now - 1000;
    });
    await refreshDue();
    toast('All cards are due now.');
  }

  async function resetAll() {
    if (resetStep < 2) {
      resetStep++;
      return;
    }
    await db.delete();
    location.reload();
  }
</script>

<div class="screen">
  <TopBar title="Diagnostics" onback={() => router.back('/settings')} />

  <section class="glass group">
    <div class="label">Study clock</div>
    <div class="num">today: {Math.round(live.todayMs / 1000)} s · pending: {Math.round(pending / 1000)} s · running: {clock.running ? 'yes' : 'no'}</div>
  </section>

  <section class="glass group">
    <div class="label">Fake speech recognition</div>
    <label class="row"><input type="checkbox" bind:checked={fakeOn} /> Use typed text instead of the microphone</label>
    <input class="field small-field" bind:value={fakeText} placeholder="what it hears (alternatives with |)" />
    <div class="row" style="--gap:6px">
      {#each ['', 'no-speech', 'network', 'not-allowed'] as e (e)}
        <button class="chip" class:on={fakeError === e} onclick={() => (fakeError = e as typeof fakeError)}>{e || 'ok'}</button>
      {/each}
    </div>
  </section>

  <section class="glass group">
    <div class="label">Voices ({voices.length})</div>
    <ul class="list">
      {#each voices as v (v.voiceURI)}
        <li class:sv-voice={v.lang.toLowerCase().replace('_', '-').startsWith('sv')}>{v.name} · {v.lang}{v.localService ? ' · local' : ''}</li>
      {/each}
    </ul>
  </section>

  <section class="glass group">
    <div class="label">Speech log</div>
    <ul class="list">
      {#each log as l (l.id)}
        <li>{l.expected} → “{l.heard[0] ?? ''}” · {l.verdict}{l.override ? ` · overridden ${l.override}` : ''}</li>
      {/each}
    </ul>
  </section>

  <section class="glass group">
    <div class="label">Testing</div>
    <button class="btn btn-glass btn-sm" onclick={makeAllDue}>Make all cards due now</button>
    <button class="btn btn-coral btn-sm" onclick={resetAll}>
      {resetStep === 0 ? 'Erase all progress…' : resetStep === 1 ? 'Really erase everything?' : 'Tap again to erase'}
    </button>
  </section>
</div>

<style>
  .group {
    padding: 16px;
    margin-bottom: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .small-field {
    font-size: 17px;
    min-height: 46px;
  }
  .list {
    margin: 0;
    padding-left: 18px;
    font-size: 13.5px;
    color: var(--text-2);
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .sv-voice {
    color: var(--teal);
  }
</style>
