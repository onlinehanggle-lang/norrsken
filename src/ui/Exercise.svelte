<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import type { ExerciseItem } from '../lib/content/types';
  import type { Grade, Mode, TimeKind, Verdict } from '../lib/types';
  import { checkTyped, type TypeCheckResult } from '../lib/check/typeMatch';
  import { checkSpeech } from '../lib/check/speechMatch';
  import { displayAnswer } from '../lib/check/variants';
  import { normalize } from '../lib/check/normalize';
  import { listen, type AsrError, type ListenHandle } from '../lib/speech/asr';
  import { MIC_BLOCKED } from '../lib/speech/help';
  import { speak } from '../lib/speech/tts';
  import { clock } from '../lib/time/clock.svelte';
  import { db } from '../lib/db/schema';
  import { data } from '../lib/app.svelte';
  import { knownForms } from '../lib/content/loader';
  import { feedback, haptic } from '../lib/feedback';
  import { settings } from '../lib/settings.svelte';
  import { isFastTyping, suggestGrade, type ExerciseResult } from '../lib/exercise';
  import { toast } from '../lib/toast.svelte';
  import AudioButton from './AudioButton.svelte';
  import Icon from './Icon.svelte';
  import SvKeys from './SvKeys.svelte';
  import RatingBar from './RatingBar.svelte';
  import Drawing from './Drawing.svelte';
  import Md from './Md.svelte';

  let {
    item,
    context = 'lesson',
    intervals,
    kind = 'practice',
    levelId,
    onresult,
  }: {
    item: ExerciseItem;
    context?: 'lesson' | 'review';
    intervals?: Record<Grade, string>;
    kind?: TimeKind;
    levelId?: string;
    onresult: (r: ExerciseResult) => void;
  } = $props();

  // The parent keys this component by item id, so reading `item` once is intended.
  // svelte-ignore state_referenced_locally
  let mode = $state<Mode>(item.mode);
  let phase = $state<'ask' | 'listening' | 'feedback'>('ask');
  let verdict = $state<Verdict | null>(null);
  let firstVerdict: Verdict | null = null;
  let reason = $state<string | undefined>();
  let overridden = $state(false);
  let typed = $state('');
  let typeRes = $state<TypeCheckResult | null>(null);
  let heard = $state('');
  let interim = $state('');
  /** The microphone is really recording (see ListenOptions.onReady). */
  let micReady = $state(false);
  /** Still waiting for the microphone after a few seconds. */
  let slowStart = $state(false);
  /** The answer is spoken shortly after feedback; it must never play into the microphone. */
  let answerSpeech: ReturnType<typeof setTimeout> | undefined;
  let asrError = $state<AsrError | null>(null);
  let suggested = $state<Grade | undefined>();
  let input = $state<HTMLInputElement>();
  let acceptOffer = $state<string | null>(null);
  let shaking = $state(false);
  let selfKnew = $state<boolean | null>(null);

  let variants: string[] = [];
  let misheard: Record<string, number> = {};
  let speechLogId: number | undefined;
  let listenHandle: ListenHandle | null = null;
  let askStart = performance.now();
  let attempts = 0;
  let credited = 0;
  let finished = false;

  // svelte-ignore state_referenced_locally
  const answer = displayAnswer(item.sv[0] ?? '');
  // svelte-ignore state_referenced_locally
  const variantKey = item.wordId ? `w:${item.wordId}` : item.id;
  // svelte-ignore state_referenced_locally
  const isSentence = item.kind === 'sentence';
  const meta = () => ({ kind, levelId, mode, chars: answer.length });

  const label = $derived(
    mode === 'read'
      ? 'Read · what does it mean?'
      : mode === 'listen'
        ? 'Listen · what did you hear?'
        : mode === 'type'
          ? 'Type it in Swedish'
          : item.speakAloud
            ? 'Read it aloud'
            : 'Say it in Swedish',
  );

  onMount(async () => {
    clock.start(mode === 'type' ? 'type' : 'question', meta());
    const v = await db.userVariants.get(variantKey);
    variants = v?.variants ?? [];
    misheard = v?.misheard ?? {};
    if (mode === 'type') {
      await tick();
      input?.focus();
    }
  });

  onDestroy(() => {
    listenHandle?.abort();
    clock.setAudioActive(false);
    if (!finished) clock.end();
  });

  function toFeedback(v: Verdict) {
    if (firstVerdict === null) firstVerdict = v;
    verdict = v;
    phase = 'feedback';
    input?.blur();
    credited += clock.end();
    clock.start('reveal', meta());
    if (v === 'right') feedback('right');
    else if (v === 'almost' || v === 'close') feedback('almost');
    else if (v === 'wrong') {
      feedback('wrong');
      shaking = true;
      setTimeout(() => (shaking = false), 450);
    }
    if (mode !== 'listen') answerSpeech = setTimeout(() => void speak(item.promptSv && mode === 'read' ? item.promptSv : answer), v === 'self' ? 120 : 420);
  }

  // ---------- read / listen
  function reveal() {
    toFeedback('self');
  }

  // ---------- type
  function check() {
    if (phase !== 'ask') return;
    if (!typed.trim()) {
      shaking = true;
      setTimeout(() => (shaking = false), 450);
      input?.focus();
      return;
    }
    const forms = knownForms(data.lexicon);
    const res = checkTyped({ accepted: item.sv, input: typed, userVariants: variants, isKnownForm: (t) => forms.has(t) });
    typeRes = res;
    reason = res.reason;
    const fast = res.verdict === 'right' && isFastTyping(performance.now() - askStart, answer.length);
    suggested = suggestGrade(res.verdict, { fast });
    if (res.verdict === 'wrong') acceptOffer = normalize(typed);
    toFeedback(res.verdict);
  }

  function dontKnow() {
    reason = 'skip';
    suggested = 1;
    toFeedback('wrong');
  }

  // ---------- speak
  async function toggleMic() {
    if (phase === 'listening') {
      // Before "Speak now" nothing can have been said, so a tap just cancels, quietly.
      if (!micReady) {
        stopListening();
        phase = verdict ? 'feedback' : 'ask';
        return;
      }
      listenHandle?.stop();
      return;
    }
    clearTimeout(answerSpeech);
    asrError = null;
    interim = '';
    micReady = false;
    slowStart = false;
    phase = 'listening';
    if (attempts > 0) clock.extendCap(30_000);
    attempts++;
    clock.setAudioActive(true);
    listenHandle = listen({
      maxMs: isSentence ? 12_000 : 7_000,
      onInterim: (t) => (interim = t),
      onReady: () => {
        if (phase !== 'listening' || mode !== 'speak') return;
        micReady = true;
        slowStart = false;
        haptic('ready');
      },
    });
    const slow = setTimeout(() => {
      if (phase === 'listening' && !micReady) slowStart = true;
    }, 3000);
    const res = await listenHandle.result;
    clearTimeout(slow);
    slowStart = false;
    listenHandle = null;
    clock.setAudioActive(false);
    // After 'Type instead' or 'Say it aloud' the abandoned recording must not grade the answer.
    if (phase !== 'listening' || mode !== 'speak') return;
    if (!res.ok) {
      phase = verdict ? 'feedback' : 'ask';
      asrError = res.error;
      // Failed attempts are logged too, with their event timeline (Settings → Back up shares it).
      void db.speechLog
        .add({ ts: Date.now(), expected: answer, heard: [], verdict: res.error, itemId: variantKey, timeline: res.timeline })
        .catch(() => undefined);
      return;
    }
    const alts = res.alternatives.map((a) => a.text);
    heard = alts[0] ?? '';
    const r = checkSpeech({ accepted: item.sv, alternatives: alts, userVariants: variants });
    reason = r.hint;
    suggested = suggestGrade(r.verdict);
    overridden = false;
    try {
      speechLogId = await db.speechLog.add({ ts: Date.now(), expected: answer, heard: alts, verdict: r.verdict, itemId: variantKey, timeline: res.timeline });
    } catch {
      speechLogId = undefined;
    }
    toFeedback(r.verdict);
  }

  /** Drop a running attempt; toggleMic ignores whatever it still returns. */
  function stopListening() {
    listenHandle?.abort();
    listenHandle = null;
    clock.setAudioActive(false);
  }

  function sayAloudInstead() {
    stopListening();
    asrError = null;
    toFeedback('self');
  }

  async function typeInstead() {
    stopListening();
    phase = 'ask';
    // Reached via 'Again' after a spoken try: that result must not tint the empty field, and
    // overriding the typed answer must not mark its speech log row (firstVerdict keeps it).
    verdict = null;
    speechLogId = undefined;
    asrError = null;
    mode = 'type';
    credited += clock.end();
    clock.start('type', meta());
    askStart = performance.now();
    await tick();
    input?.focus();
  }

  // ---------- overrides & accepted variants
  async function saveVariants() {
    await db.userVariants.put({ itemId: variantKey, variants: [...variants], misheard: { ...misheard } });
  }

  async function override(right: boolean) {
    overridden = true;
    verdict = right ? 'right' : 'wrong';
    suggested = right ? 3 : 1;
    if (speechLogId !== undefined) void db.speechLog.update(speechLogId, { override: right ? 'right' : 'wrong' });
    if (right && mode === 'speak' && heard) {
      const key = normalize(heard);
      misheard[key] = (misheard[key] ?? 0) + 1;
      if (misheard[key] >= 2 && !variants.includes(key)) {
        variants.push(key);
        toast(`From now on, “${heard}” counts as right here.`);
      }
      await saveVariants();
    }
    if (!right) acceptOffer = null;
  }

  async function acceptVariant() {
    if (!acceptOffer) return;
    variants.push(acceptOffer);
    await saveVariants();
    toast(`“${acceptOffer}” will count as right from now on.`);
    acceptOffer = null;
    await override(true);
  }

  // ---------- finish
  function finish(grade?: Grade) {
    if (finished) return;
    finished = true;
    credited += clock.end();
    let correct: boolean;
    if (context === 'review') correct = (grade ?? 1) > 1;
    // 'close' asks "Did you say it right?" with the same Missed it / Got it buttons as self-grading.
    else if (verdict === 'self' || verdict === 'close') correct = !!selfKnew;
    else correct = verdict === 'right' || verdict === 'almost';
    onresult({
      correct,
      verdict: firstVerdict ?? verdict ?? 'self',
      reason,
      overridden,
      answer: mode === 'type' ? typed : heard || undefined,
      grade,
      activeMs: credited,
      mode,
    });
  }

  function selfGrade(knew: boolean) {
    selfKnew = knew;
    finish();
  }

  function onKey(e: KeyboardEvent) {
    if (e.key !== 'Enter') return;
    if (phase === 'ask' && mode === 'type') {
      e.preventDefault();
      check();
    } else if (phase === 'feedback' && context === 'lesson' && verdict !== 'self' && verdict !== 'close') {
      e.preventDefault();
      finish();
    }
  }

  const reasonText: Record<string, string> = {
    diacritics: 'Watch the å, ä and ö.',
    article: 'Don’t forget the article: en or ett.',
    gender: 'Right word, wrong article: check en/ett.',
    otherForm: 'That’s a real word, but a different one or a different form.',
    typo: 'Just a small typo.',
    order: 'All the right words, but the word order is off.',
    skip: 'No problem. Here it is.',
    missingArticle: 'Say the article too: en or ett.',
  };

  const verdictText = $derived(
    verdict === 'right'
      ? overridden
        ? 'Counted as right'
        : 'Rätt!'
      : verdict === 'almost'
        ? 'Almost'
        : verdict === 'close'
          ? 'Close. Did you say it right?'
          : verdict === 'wrong'
            ? overridden
              ? 'Counted as wrong'
              : 'Not quite'
            : '',
  );
</script>

<svelte:window onkeydown={onKey} />

<div class="ex" class:shake={shaking}>
  <div class="label mode-label">
    <Icon name={mode === 'speak' ? 'mic' : mode === 'listen' ? 'speaker' : mode === 'type' ? 'keyboard' : 'eye'} size={15} />
    {label}
  </div>

  <!-- ===== prompt ===== -->
  <section class="prompt">
    {#if mode === 'read'}
      <div class="sv big">{item.promptSv ?? answer}</div>
    {:else if mode === 'listen'}
      <div class="listen">
        <AudioButton text={item.promptSv ?? answer} size={104} autoplay withSlow />
        {#if phase === 'feedback'}<div class="sv mid pop">{item.promptSv ?? answer}</div>{/if}
      </div>
    {:else if mode === 'speak' && item.speakAloud}
      <div class="sv big">{item.promptSv ?? answer}</div>
    {:else}
      <div class="en big">{item.promptEn ?? item.en ?? ''}</div>
    {/if}
    {#if item.cue}<div class="cue"><Md text={item.cue} inline /></div>{/if}
  </section>

  <!-- ===== interaction ===== -->
  {#if mode === 'type'}
    <div class="typing">
      <input
        bind:this={input}
        bind:value={typed}
        class="field sv"
        class:right={verdict === 'right'}
        class:almost={verdict === 'almost'}
        class:wrong={verdict === 'wrong'}
        lang="sv"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="på svenska…"
        readonly={phase === 'feedback'}
        aria-label="Your answer in Swedish"
      />
      {#if phase === 'ask'}<SvKeys {input} />{/if}
    </div>
  {:else if mode === 'speak' && phase !== 'feedback'}
    <div class="mic-area">
      <button
        class="mic"
        class:on={phase === 'listening' && micReady}
        class:warming={phase === 'listening' && !micReady}
        onclick={toggleMic}
        aria-label={phase === 'listening' ? 'Stop listening' : 'Start speaking'}
      >
        <Icon name={phase === 'listening' && micReady ? 'wave' : 'mic'} size={38} stroke={2.2} />
        {#if phase === 'listening' && micReady}<span class="halo"></span><span class="halo h2"></span>{/if}
      </button>
      <div class="hint" class:go={phase === 'listening' && micReady && !interim}>
        {#if phase === 'listening'}
          {interim ? `“${interim}”` : micReady ? 'Speak now!' : slowStart ? 'Starting the microphone…' : 'Wait…'}
        {:else}
          Tap, wait for “Speak now”
        {/if}
      </div>
      {#if asrError}{@render micError()}{/if}
      <div class="alt-actions">
        <button class="btn btn-ghost btn-sm" onclick={sayAloudInstead}>Say it aloud, check myself</button>
        <button class="btn btn-ghost btn-sm" onclick={typeInstead}>Type instead</button>
      </div>
    </div>
  {/if}

  <!-- A failed "Again" lands back on the feedback, so its message shows here. -->
  {#if phase === 'feedback' && mode === 'speak' && asrError}{@render micError()}{/if}

  {#snippet micError()}
    <div class="err">
      {#if asrError === 'no-speech'}Didn’t hear anything. Wait for “Speak now”, then say it.
      {:else if asrError === 'no-match'}Heard you, but couldn’t make out the word. Say it a bit longer – or say it twice.
      {:else if asrError === 'start-timeout'}The microphone didn’t start. Tap to try again.
      {:else if asrError === 'not-allowed'}{MIC_BLOCKED}
      {:else if asrError === 'network'}Speech recognition needs internet.
      {:else if asrError === 'language-not-supported'}Your phone can’t recognize Swedish speech right now.
      {:else if asrError === 'unsupported'}This browser can’t recognize speech.
      {:else}Something went wrong with the microphone.{/if}
    </div>
  {/snippet}

  <!-- ===== feedback ===== -->
  {#if phase === 'feedback'}
    <section class="fb enter">
      {#if verdict !== 'self'}
        <div class="verdict {verdict}">
          <Icon name={verdict === 'right' ? 'check' : verdict === 'wrong' ? 'x' : 'info'} size={20} stroke={2.6} />
          <span>{verdictText}</span>
        </div>
        {#if reason && reasonText[reason] && verdict !== 'right'}<div class="reason">{reasonText[reason]}</div>{/if}
        {#if reason === 'missingArticle' && verdict === 'right'}<div class="reason">{reasonText.missingArticle}</div>{/if}
      {/if}

      {#if mode === 'type' && typeRes && typeRes.reason !== 'exact' && typed}
        <div class="diff sv" aria-label="Your answer compared with the right one">
          {#each typeRes.diff as part, i (i)}<span class={part.t}>{part.s}</span>{/each}
        </div>
      {/if}
      {#if mode === 'speak' && heard}
        <div class="heard">Heard: <span class="sv">“{heard}”</span></div>
      {/if}

      {#if mode !== 'listen' || verdict === 'self'}
        <div class="answer">
          <div class="sv ans">{mode === 'read' ? (item.promptSv ?? answer) : answer}</div>
          <AudioButton text={mode === 'read' ? (item.promptSv ?? answer) : answer} size={44} withSlow />
        </div>
      {/if}
      {#if item.en && (mode === 'read' || mode === 'listen' || isSentence || verdict !== 'right')}
        <div class="meaning"><span class="badge en">EN</span> {item.en}</div>
      {/if}
      {#if item.de && settings.showGerman && (mode === 'read' || mode === 'listen')}
        <div class="meaning"><span class="badge de">DE</span> {item.de}</div>
      {/if}
      {#if item.note}<div class="note"><Md text={item.note} /></div>{/if}
      {#if item.art && verdict !== 'right' && verdict !== 'self'}
        <div class="art"><Drawing file={item.art} size={150} /></div>
      {/if}
    </section>
  {/if}

  <!-- ===== actions ===== -->
  <div class="actions">
    {#if phase === 'ask' && (mode === 'read' || mode === 'listen')}
      <button class="btn btn-glass btn-block" onclick={reveal}><Icon name="eye" size={20} /> Show answer</button>
    {:else if phase === 'ask' && mode === 'type'}
      <div class="row">
        <button class="btn btn-ghost" onclick={dontKnow}>I don’t know</button>
        <button class="btn btn-primary spacer" onclick={check}>Check</button>
      </div>
    {:else if phase === 'feedback'}
      {#if verdict !== 'self' && verdict !== 'right' && !overridden}
        <div class="override row">
          {#if acceptOffer && mode === 'type'}
            <button class="btn btn-glass btn-sm" onclick={acceptVariant}>Accept my answer</button>
          {/if}
          {#if mode === 'speak' || verdict === 'close'}
            <button class="btn btn-glass btn-sm" onclick={() => override(true)}>I said it right</button>
          {/if}
          {#if mode === 'speak'}
            <button class="btn btn-glass btn-sm" onclick={toggleMic}><Icon name="mic" size={16} /> Again</button>
          {/if}
        </div>
      {:else if verdict === 'right' && !overridden && (mode === 'speak' || mode === 'type')}
        <div class="override row">
          <button class="btn btn-ghost btn-sm" onclick={() => override(false)}>Actually, I got it wrong</button>
        </div>
      {/if}

      {#if context === 'review'}
        <RatingBar intervals={intervals ?? { 1: '', 2: '', 3: '', 4: '' }} {suggested} onrate={(g) => finish(g)} />
      {:else if verdict === 'self' || verdict === 'close'}
        <div class="row">
          <button class="btn btn-glass spacer" onclick={() => selfGrade(false)}><Icon name="x" size={18} /> Missed it</button>
          <button class="btn btn-primary spacer" onclick={() => selfGrade(true)}><Icon name="check" size={18} /> Got it</button>
        </div>
      {:else}
        <button class="btn btn-primary btn-block" onclick={() => finish()}>Continue <Icon name="arrowRight" size={18} /></button>
      {/if}
    {/if}
  </div>
</div>

<style>
  .ex {
    display: flex;
    flex-direction: column;
    gap: 18px;
    flex: 1;
  }
  .mode-label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--teal);
  }
  .prompt {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 6px 2px;
  }
  .big {
    font-size: clamp(30px, 8.5vw, 40px);
    font-weight: 600;
    line-height: 1.15;
    letter-spacing: -0.02em;
  }
  .en.big {
    font-family: var(--font-display);
    color: #fff;
  }
  .mid {
    font-size: 28px;
    font-weight: 600;
  }
  .cue {
    color: var(--amber);
    font-size: 16px;
  }
  .listen {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 18px;
    padding: 10px 0 4px;
  }
  .typing {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .field.right {
    border-color: var(--teal);
    background: rgba(61, 219, 176, 0.08);
  }
  .field.almost {
    border-color: var(--amber);
    background: rgba(255, 184, 107, 0.07);
  }
  .field.wrong {
    border-color: var(--coral);
    background: rgba(255, 107, 129, 0.07);
  }
  .mic-area {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding: 8px 0;
  }
  .mic {
    position: relative;
    width: 112px;
    height: 112px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: #120a33;
    background: radial-gradient(circle at 35% 30%, #b8acff, #7a66e6 70%);
    box-shadow:
      0 18px 44px -14px rgba(142, 124, 240, 0.85),
      inset 0 2px 0 rgba(255, 255, 255, 0.35);
    transition: transform 0.15s var(--ease-out);
  }
  .mic:active {
    transform: scale(0.94);
  }
  /* Tapped, but the microphone isn't recording yet: don't invite speech. */
  .mic.warming {
    opacity: 0.55;
    filter: saturate(0.4);
    animation: warm 0.9s ease-in-out infinite alternate;
  }
  @keyframes warm {
    to {
      transform: scale(0.96);
    }
  }
  .mic.on {
    background: radial-gradient(circle at 35% 30%, #7ff3d2, #2bc39b 70%);
    color: var(--teal-ink);
    box-shadow: 0 18px 44px -12px rgba(61, 219, 176, 0.9);
  }
  .halo {
    position: absolute;
    inset: -6px;
    border-radius: 50%;
    border: 2px solid rgba(61, 219, 176, 0.65);
    animation: halo 1.4s ease-out infinite;
  }
  .h2 {
    animation-delay: 0.7s;
  }
  @keyframes halo {
    from {
      transform: scale(1);
      opacity: 0.9;
    }
    to {
      transform: scale(1.6);
      opacity: 0;
    }
  }
  .hint {
    font-family: var(--font-display);
    color: var(--text-2);
    min-height: 54px;
    display: grid;
    place-items: center;
    text-align: center;
    font-size: 18px;
  }
  .hint.go {
    color: var(--teal);
    font-size: 24px;
    font-weight: 700;
  }
  .err {
    color: var(--coral);
    font-size: 15px;
    text-align: center;
  }
  .alt-actions {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    justify-content: center;
  }
  .fb {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 16px;
    border-radius: 22px;
    background: var(--glass);
    border: 1px solid var(--line);
  }
  .verdict {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: var(--font-display);
    font-weight: 650;
    font-size: 19px;
  }
  .verdict.right {
    color: var(--teal);
  }
  .verdict.almost,
  .verdict.close {
    color: var(--amber);
  }
  .verdict.wrong {
    color: var(--coral);
  }
  .reason {
    color: var(--text-2);
    font-size: 15px;
  }
  .diff {
    font-size: 21px;
    letter-spacing: 0.01em;
  }
  .diff .extra {
    color: var(--coral);
    text-decoration: line-through;
  }
  .diff .missing {
    color: var(--teal);
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .heard {
    color: var(--text-2);
  }
  .answer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .ans {
    font-size: 26px;
    font-weight: 600;
    color: #fff;
  }
  .meaning {
    display: flex;
    gap: 8px;
    align-items: baseline;
    font-size: 17px;
  }
  .note {
    padding-top: 6px;
    border-top: 1px solid var(--line);
  }
  .note :global(.md) {
    font-size: 15.5px;
    color: var(--text-2);
  }
  .art {
    display: grid;
    place-items: center;
  }
  .actions {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-top: 6px;
  }
  .override {
    justify-content: center;
    flex-wrap: wrap;
    --gap: 8px;
  }
</style>
