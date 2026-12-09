<script lang="ts">
  import { onMount } from 'svelte';
  import TopBar from '../ui/TopBar.svelte';
  import Icon from '../ui/Icon.svelte';
  import Sheet from '../ui/Sheet.svelte';
  import VoiceHelp from '../ui/VoiceHelp.svelte';
  import { settings, saveSettings } from '../lib/settings.svelte';
  import { loadVoices, onVoicesChange, swedishVoices, speak, pickVoice } from '../lib/speech/tts';
  import { asrSupported, micPermission } from '../lib/speech/asr';
  import { backupSummary, parseBackup, restoreBackup, shareBackup, type Backup } from '../lib/backup';
  import { applyUpdate, checkForUpdates } from '../lib/pwa';
  import { app } from '../lib/app.svelte';
  import { router } from '../lib/router.svelte';
  import { toast } from '../lib/toast.svelte';

  let voices = $state<SpeechSynthesisVoice[]>([]);
  let mic = $state('unknown');
  let usage = $state('');
  let pending = $state<Backup | null>(null);
  let restoreOpen = $state(false);
  let fileInput = $state<HTMLInputElement>();
  let checking = $state(false);
  let voiceHelp = $state(false);
  let backupNote = $state(false);

  onMount(async () => {
    await loadVoices();
    voices = swedishVoices();
    mic = await micPermission();
    const est = await navigator.storage?.estimate?.();
    if (est?.usage !== undefined) usage = `${(est.usage / 1e6).toFixed(1)} MB used on this phone`;
  });
  // Chrome on Android may list its voices only a few seconds after start-up.
  onMount(() => onVoicesChange(() => (voices = swedishVoices())));

  // pickVoice reads tts.ts's plain list; depending on `voices` keeps the highlight in step with it.
  const activeVoice = $derived(voices.length ? (pickVoice(settings.voiceURI)?.voiceURI ?? '') : '');

  async function testVoice() {
    await speak('Hej! Jag heter Norrsken. Vad heter du?');
  }

  async function backup() {
    const ok = await shareBackup();
    if (ok) {
      await saveSettings({ lastBackupAt: Date.now() });
      // Android reports success as soon as an app is picked, before that app has saved anything.
      // A note rather than a toast: a toast would be gone by the time the user is back from Drive.
      backupNote = true;
    }
  }

  async function pickFile(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      pending = parseBackup(await f.text());
      restoreOpen = true;
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    } finally {
      if (fileInput) fileInput.value = '';
    }
  }

  async function confirmRestore() {
    if (!pending) return;
    restoreOpen = false;
    await restoreBackup(pending);
    toast('Restored. Reloading…');
    setTimeout(() => location.reload(), 800);
  }

  async function updates() {
    checking = true;
    try {
      const found = await checkForUpdates();
      // Once the new version is ready, the button turns into 'Update now' by itself.
      if (!app.updateReady) toast(found ? 'New version found. Downloading…' : 'You have the latest version.');
    } catch {
      toast('Couldn’t check. Your phone seems to be offline.');
    } finally {
      checking = false;
    }
  }

  const lastBackup = $derived(settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'never');
</script>

<div class="screen">
  <TopBar title="Settings" onback={() => router.back('/')} />

  <section class="glass group">
    <div class="label">Daily goal</div>
    <div class="row">
      <input type="range" min="5" max="60" step="5" value={settings.dailyGoalMin} oninput={(e) => saveSettings({ dailyGoalMin: Number(e.currentTarget.value) })} aria-label="Daily goal in minutes" />
      <span class="num val">{settings.dailyGoalMin} min</span>
    </div>
  </section>

  <section class="glass group">
    <div class="label">Swedish voice</div>
    {#if voices.length}
      <div class="voices">
        {#each voices as v (v.voiceURI)}
          <button class="voice" class:on={activeVoice === v.voiceURI} onclick={() => saveSettings({ voiceURI: v.voiceURI })}>
            <span class="dot"></span>
            <span class="vname">{v.name}</span>
          </button>
        {/each}
      </div>
    {/if}
    <div class="row">
      <span class="small muted">Speed</span>
      <input type="range" min="0.6" max="1.2" step="0.05" value={settings.ttsRate} oninput={(e) => saveSettings({ ttsRate: Number(e.currentTarget.value) })} aria-label="Speech speed" />
      <span class="num val">{settings.ttsRate.toFixed(2)}×</span>
    </div>
    <button class="btn btn-glass btn-sm" onclick={testVoice}><Icon name="speaker" size={17} /> Test the voice</button>
    <!-- Chrome on Android lists Swedish even when no Swedish voice is installed, so the help stays one tap away. -->
    {#if !voices.length}
      <VoiceHelp />
    {:else if voiceHelp}
      <VoiceHelp title="Doesn’t sound Swedish?" />
    {:else}
      <button class="btn btn-ghost btn-sm" onclick={() => (voiceHelp = true)}>Doesn’t sound Swedish?</button>
    {/if}
  </section>

  <section class="glass group">
    <div class="label">Exercises</div>
    <button class="toggle" onclick={() => saveSettings({ speakEnabled: !settings.speakEnabled })}>
      <span class="ttext"><span>Speaking exercises</span><span class="faint tiny">{asrSupported ? `Microphone: ${mic}` : 'Not supported in this browser'}</span></span>
      <span class="switch" class:on={settings.speakEnabled && asrSupported}></span>
    </button>
    <button class="toggle" onclick={() => saveSettings({ showGerman: !settings.showGerman })}>
      <span class="ttext"><span>Show German meanings</span><span class="faint tiny">Next to the English ones</span></span>
      <span class="switch" class:on={settings.showGerman}></span>
    </button>
    <button class="toggle" onclick={() => saveSettings({ hideVulgar: !settings.hideVulgar })}>
      <span class="ttext"><span>Skip swear words</span><span class="faint tiny">Common in spoken Swedish, but optional</span></span>
      <span class="switch" class:on={settings.hideVulgar}></span>
    </button>
    <button class="toggle" onclick={() => saveSettings({ sounds: !settings.sounds })}>
      <span class="ttext"><span>Sounds</span></span>
      <span class="switch" class:on={settings.sounds}></span>
    </button>
    <button class="toggle" onclick={() => saveSettings({ haptics: !settings.haptics })}>
      <span class="ttext"><span>Vibration</span></span>
      <span class="switch" class:on={settings.haptics}></span>
    </button>
  </section>

  <section class="glass group">
    <div class="label">Memory target</div>
    <div class="row">
      <input type="range" min="0.8" max="0.95" step="0.01" value={settings.retention} oninput={(e) => saveSettings({ retention: Number(e.currentTarget.value) })} aria-label="Target retention" />
      <span class="num val">{Math.round(settings.retention * 100)}%</span>
    </div>
    <p class="faint tiny">How sure you want to be of remembering a card when it comes back. Higher means more reviews; 90% is the sweet spot.</p>
  </section>

  <section class="glass group">
    <div class="label">Backup</div>
    <p class="small muted">Your progress lives only on this phone. Last backup: <b>{lastBackup}</b>.</p>
    <div class="row" style="--gap:8px">
      <button class="btn btn-primary btn-sm spacer" onclick={backup}><Icon name="upload" size={17} /> Back up now</button>
      <button class="btn btn-glass btn-sm spacer" onclick={() => fileInput?.click()}><Icon name="download" size={17} /> Restore</button>
    </div>
    {#if backupNote}<p class="small muted">Check that the backup file saved.</p>{/if}
    <input bind:this={fileInput} type="file" accept=".txt,.json,text/plain,application/json" hidden onchange={pickFile} />
  </section>

  <section class="glass group">
    <div class="label">App</div>
    <div class="small muted">Version {__BUILD_ID__} · content {app.catalogVersion}</div>
    <div class="small muted">{usage}{app.persisted ? ' · protected from automatic clean-up' : ''}</div>
    {#if app.updateReady}
      <button class="btn btn-primary btn-sm" onclick={() => applyUpdate()}><Icon name="sparkle" size={17} /> Update now</button>
    {:else}
      <button class="btn btn-glass btn-sm" onclick={updates} disabled={checking}><Icon name="refresh" size={17} /> {checking ? 'Checking…' : 'Check for updates'}</button>
    {/if}
  </section>

  <section class="glass group">
    <div class="label">Sources</div>
    <ul class="src small muted">
      <li>Word frequencies: the Swedish Kelly list (Språkbanken, University of Gothenburg, CC BY 4.0)</li>
      <li>Coursebook frequencies: SVALex (Språkbanken, CC BY-NC-SA 4.0)</li>
      <li>Spoken frequencies: OpenSubtitles 2018 via FrequencyWords by Hermit Dave (CC BY-SA 4.0)</li>
      <li>Fonts: Space Grotesk and Inter (SIL Open Font License)</li>
    </ul>
    <button class="btn btn-ghost btn-sm" onclick={() => router.go('/debug')}><Icon name="bug" size={16} /> Diagnostics</button>
  </section>
</div>

<Sheet bind:open={restoreOpen} title="Restore this backup?">
  {#if pending}
    {@const sum = backupSummary(pending)}
    <p class="muted">
      From {new Date(sum.exportedAt).toLocaleString()}: {sum.cards} cards, {sum.reviews} reviews, {sum.days} days of stats.
      It replaces everything on this phone. Your current data is downloaded first, just in case.
    </p>
    <div class="row" style="--gap:10px">
      <button class="btn btn-glass spacer" onclick={() => (restoreOpen = false)}>Cancel</button>
      <button class="btn btn-coral spacer" onclick={confirmRestore}>Restore</button>
    </div>
  {/if}
</Sheet>

<style>
  .group {
    padding: 16px;
    margin-bottom: 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .val {
    min-width: 62px;
    text-align: right;
  }
  .voices {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .voice {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 14px;
    background: var(--glass);
    border: 1px solid var(--line);
    text-align: left;
  }
  .voice .vname {
    flex: 1;
  }
  .voice .dot {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    border: 2px solid var(--text-3);
  }
  .voice.on {
    border-color: rgba(61, 219, 176, 0.5);
  }
  .voice.on .dot {
    border-color: var(--teal);
    background: var(--teal);
    box-shadow: 0 0 8px var(--teal);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: 12px;
    text-align: left;
    min-height: 44px;
  }
  .ttext {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  .src {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
</style>
