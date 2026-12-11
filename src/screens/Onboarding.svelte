<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import Icon from '../ui/Icon.svelte';
  import VoiceHelp from '../ui/VoiceHelp.svelte';
  import { saveSettings, settings } from '../lib/settings.svelte';
  import { loadVoices, onVoicesChange, speak, swedishVoices, ttsSupported } from '../lib/speech/tts';
  import { asrSupported, listen, type ListenHandle } from '../lib/speech/asr';
  import { MIC_BLOCKED } from '../lib/speech/help';
  import { haptic } from '../lib/feedback';

  let step = $state(0);
  let voices = $state<SpeechSynthesisVoice[]>([]);
  let voiceHelp = $state(false);
  let micState = $state<'idle' | 'listening' | 'ok' | 'fail'>('idle');
  let heard = $state('');
  let micError = $state('');
  let goal = $state(settings.dailyGoalMin || 20);
  let micHandle: ListenHandle | null = null;
  /** The microphone is really recording (see ListenOptions.onReady). */
  let micReady = $state(false);
  /** Still waiting for the microphone after a few seconds. */
  let slowStart = $state(false);

  /** Leaving the microphone step ends a test that's still running. */
  function endMicTest() {
    micHandle?.abort();
    micHandle = null;
    if (micState === 'listening') micState = 'idle';
  }
  onDestroy(endMicTest);

  onMount(() => {
    const refresh = () => (voices = swedishVoices());
    void loadVoices().then(refresh);
    // Chrome on Android may list its voices only a few seconds after start-up.
    return onVoicesChange(refresh);
  });

  function hello() {
    void speak('Hej! Välkommen till Norrsken.');
  }

  async function testMic() {
    // A second tap ends the attempt (like in the exercises) instead of starting another one.
    if (micState === 'listening') {
      // Before "Speak now" nothing can have been said, so a tap just cancels, quietly.
      if (!micReady) endMicTest();
      else micHandle?.stop();
      return;
    }
    micState = 'listening';
    micReady = false;
    slowStart = false;
    heard = '';
    micError = '';
    const h = listen({
      maxMs: 6000,
      onInterim: (t) => (heard = t),
      onReady: () => {
        if (micState !== 'listening' || step !== 2) return;
        micReady = true;
        slowStart = false;
        haptic('ready');
      },
    });
    micHandle = h;
    const slow = setTimeout(() => {
      if (micState === 'listening' && !micReady) slowStart = true;
    }, 3000);
    const r = await h.result;
    clearTimeout(slow);
    slowStart = false;
    if (micHandle === h) micHandle = null;
    if (micState !== 'listening') return; // cancelled, or the step was left
    if (r.ok) {
      heard = r.alternatives[0]?.text ?? '';
      micState = 'ok';
    } else {
      micState = 'fail';
      micError =
        r.error === 'not-allowed'
          ? MIC_BLOCKED
          : r.error === 'network'
            ? 'Speech recognition needs an internet connection.'
            : r.error === 'no-speech'
              ? 'Didn’t hear anything. Wait for “Speak now”, then say it.'
              : r.error === 'no-match'
                ? 'Heard you, but couldn’t make out the words. Try again a little slower.'
                : r.error === 'start-timeout'
                  ? 'The microphone didn’t start. Tap to try again.'
                  : r.error === 'aborted'
                ? 'Tap the mic to try again.'
                : r.error === 'language-not-supported'
                  ? 'Your phone can’t recognize Swedish speech right now. You can type instead.'
                  : 'Speech recognition isn’t available here.';
    }
  }

  async function finish() {
    await saveSettings({ dailyGoalMin: goal, onboarded: true, firstUseAt: settings.firstUseAt || Date.now() });
  }

  async function skipSpeaking() {
    endMicTest();
    await saveSettings({ speakEnabled: false });
    step = 3;
  }
</script>

<div class="screen full onb">
  <div class="dots" aria-hidden="true">
    {#each [0, 1, 2, 3] as i (i)}<span class:on={i <= step}></span>{/each}
  </div>

  {#key step}
    <div class="panel" in:fly={{ x: 50, duration: 320 }}>
      {#if step === 0}
        <div class="hero">
          <div class="logo sv">Norrsken</div>
          <p class="tag">Swedish, explained the way you think: through German and English.</p>
        </div>
        <ul class="points">
          <li><Icon name="star" size={18} /> Pronunciation first, then grammar and the 3000 most common words</li>
          <li><Icon name="bulb" size={18} /> A memory hook and a drawing for every word</li>
          <li><Icon name="mic" size={18} /> Speak, listen, read and type. Never multiple choice</li>
          <li><Icon name="clock" size={18} /> Daily training that remembers what you forget</li>
        </ul>
        <button class="btn btn-primary btn-block" onclick={() => (step = 1)}>Let’s set up <Icon name="arrowRight" size={18} /></button>
      {:else if step === 1}
        <h1>Can you hear Swedish?</h1>
        <p class="muted">Lessons speak Swedish with your phone’s voice. Tap play.</p>
        <div class="center big-play">
          <button class="playbtn" onclick={hello} aria-label="Play a Swedish greeting"><Icon name="play" size={40} fill stroke={1} /></button>
          <div class="sv muted">“Hej! Välkommen till Norrsken.”</div>
        </div>
        {#if !ttsSupported}
          <p class="warn">This browser can’t speak. Open the app in Chrome.</p>
        {:else if !voices.length || voiceHelp}
          <!-- Chrome on Android lists Swedish even without a Swedish voice, so the help also opens
               from "No sound or not Swedish". -->
          <VoiceHelp />
        {/if}
        <div class="actions">
          <button class="btn btn-ghost" onclick={() => (voiceHelp = true)}>No sound or not Swedish</button>
          <button class="btn btn-primary btn-block" onclick={() => (step = 2)}>Sounds Swedish <Icon name="check" size={18} /></button>
        </div>
      {:else if step === 2}
        <h1>Now you speak</h1>
        <p class="muted">Speaking exercises use the microphone. Tap the mic, wait for <b>Speak now</b>, then say <b class="sv">“Hej, jag lär mig svenska!”</b></p>
        <div class="center big-play">
          <button class="playbtn mic" class:on={micState === 'listening' && micReady} class:warming={micState === 'listening' && !micReady} onclick={testMic} disabled={!asrSupported} aria-label="Test the microphone">
            <Icon name={micState === 'listening' && micReady ? 'wave' : 'mic'} size={40} />
          </button>
          <div class="sv heard">{heard ? `“${heard}”` : micState === 'listening' ? (micReady ? 'Speak now!' : slowStart ? 'Starting the microphone…' : 'Wait…') : ''}</div>
          {#if micState === 'ok'}<div class="ok"><Icon name="check" size={18} stroke={2.6} /> Works!</div>{/if}
          {#if micError}<div class="warn">{micError}</div>{/if}
          {#if !asrSupported}<div class="warn">This browser can’t recognize speech. Use Chrome.</div>{/if}
        </div>
        <div class="actions">
          <button class="btn btn-ghost" onclick={skipSpeaking}>Skip, I’ll type instead</button>
          <button
            class="btn btn-primary btn-block"
            onclick={() => {
              endMicTest();
              step = 3;
            }}>Continue <Icon name="arrowRight" size={18} /></button
          >
        </div>
      {:else}
        <h1>Your daily goal</h1>
        <p class="muted">Real study minutes per day. Only the time you’re actually learning counts.</p>
        <div class="goals">
          {#each [10, 15, 20, 30, 45] as g (g)}
            <button class="goal" class:on={goal === g} onclick={() => (goal = g)}>
              <span class="num gn">{g}</span><span class="tiny">min</span>
            </button>
          {/each}
        </div>
        <div class="actions">
          <button class="btn btn-primary btn-block" onclick={finish}>Start learning <Icon name="star" size={18} fill stroke={1} /></button>
        </div>
      {/if}
    </div>
  {/key}
</div>

<style>
  .onb {
    gap: 20px;
  }
  .dots {
    display: flex;
    gap: 6px;
    justify-content: center;
    padding-top: 6px;
  }
  .dots span {
    width: 26px;
    height: 5px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.12);
    transition: background 0.3s;
  }
  .dots span.on {
    background: var(--teal);
  }
  .panel {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }
  .hero {
    margin: 8vh 0 2vh;
    text-align: center;
  }
  .logo {
    font-size: 54px;
    font-weight: 700;
    letter-spacing: -0.035em;
    background: linear-gradient(90deg, #3ddbb0, #8e7cf0 55%, #f38bc2);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .tag {
    margin-top: 10px;
    font-size: 18px;
    color: var(--text-2);
  }
  .points {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .points li {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    padding: 12px 14px;
    border-radius: 16px;
    background: var(--glass);
    border: 1px solid var(--line);
  }
  .points :global(svg) {
    color: var(--teal);
    flex: none;
    margin-top: 2px;
  }
  .big-play {
    gap: 14px;
    padding: 18px 0;
  }
  .playbtn {
    width: 108px;
    height: 108px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: var(--teal-ink);
    background: radial-gradient(circle at 35% 30%, #a8ffe6, var(--teal) 65%);
    box-shadow: 0 18px 44px -12px rgba(61, 219, 176, 0.8);
  }
  .playbtn.mic {
    color: #120a33;
    background: radial-gradient(circle at 35% 30%, #c9c0ff, var(--violet) 65%);
    box-shadow: 0 18px 44px -12px rgba(142, 124, 240, 0.85);
  }
  /* Tapped, but the microphone isn't recording yet: don't invite speech. */
  .playbtn.mic.warming {
    opacity: 0.55;
    filter: saturate(0.4);
  }
  .playbtn.mic.on {
    color: var(--teal-ink);
    background: radial-gradient(circle at 35% 30%, #a8ffe6, var(--teal) 65%);
  }
  .heard {
    min-height: 28px;
    font-size: 20px;
  }
  .ok {
    color: var(--teal);
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .warn {
    color: var(--amber);
    font-size: 15px;
    text-align: center;
  }
  .actions {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .goals {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
  }
  .goal {
    aspect-ratio: 1;
    border-radius: 18px;
    background: var(--glass);
    border: 1.5px solid var(--line);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: var(--text-2);
  }
  .goal.on {
    border-color: var(--teal);
    background: rgba(61, 219, 176, 0.12);
    color: var(--text);
    box-shadow: 0 0 22px -6px var(--teal);
  }
  .gn {
    font-size: 24px;
    font-weight: 600;
  }
</style>
