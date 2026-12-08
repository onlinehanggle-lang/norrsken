<script lang="ts">
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import Aurora from './ui/Aurora.svelte';
  import BottomNav from './ui/BottomNav.svelte';
  import Toasts from './ui/Toasts.svelte';
  import Home from './screens/Home.svelte';
  import Level from './screens/Level.svelte';
  import Lesson from './screens/Lesson.svelte';
  import Training from './screens/Training.svelte';
  import Words from './screens/Words.svelte';
  import WordDetail from './screens/WordDetail.svelte';
  import Stats from './screens/Stats.svelte';
  import Settings from './screens/Settings.svelte';
  import Onboarding from './screens/Onboarding.svelte';
  import Debug from './screens/Debug.svelte';
  import { app, initApp } from './lib/app.svelte';
  import { router } from './lib/router.svelte';
  import { settings } from './lib/settings.svelte';
  import { onSpeakingChange } from './lib/speech/tts';
  import { clock } from './lib/time/clock.svelte';

  const NAV_SCREENS = new Set(['home', 'train', 'words', 'word', 'stats']);

  onMount(() => {
    void initApp();
    // Time keeps counting while the Swedish voice is speaking.
    return onSpeakingChange((on) => clock.setAudioActive(on));
  });

  const r = $derived(router.route);
  const showNav = $derived(app.ready && settings.onboarded && NAV_SCREENS.has(r.name) && !(r.name === 'train' && app.sessionActive));
</script>

<Aurora />

{#if app.artLib}
  <div class="sprite" aria-hidden="true">{@html app.artLib}</div>
{/if}

{#if app.error}
  <div class="screen center fatal">
    <div class="stack" style="--gap:14px">
      <h2>Something went wrong</h2>
      <p class="muted">{app.error}</p>
      <button class="btn btn-glass" onclick={() => location.reload()}>Reload</button>
    </div>
  </div>
{:else if !app.ready}
  <div class="splash center" out:fade={{ duration: 200 }}>
    <div class="logo sv">Norrsken</div>
  </div>
{:else if !settings.onboarded}
  <Onboarding />
{:else}
  {#key r.path}
    <div class="route" in:fade={{ duration: 220, delay: 60 }}>
      {#if r.name === 'home'}
        <Home />
      {:else if r.name === 'level'}
        <Level id={r.params.id} />
      {:else if r.name === 'lesson'}
        <Lesson id={r.params.id} part={r.params.part as 'teach' | 'practice' | 'test'} />
      {:else if r.name === 'train'}
        <Training quick={r.params.quick === 'quick'} />
      {:else if r.name === 'words'}
        <Words />
      {:else if r.name === 'word'}
        <WordDetail id={r.params.id} />
      {:else if r.name === 'stats'}
        <Stats />
      {:else if r.name === 'settings'}
        <Settings />
      {:else if r.name === 'debug'}
        <Debug />
      {/if}
    </div>
  {/key}
  {#if showNav}<BottomNav />{/if}
{/if}

<Toasts />

<style>
  .sprite {
    position: absolute;
    width: 0;
    height: 0;
    overflow: hidden;
  }
  .splash {
    position: fixed;
    inset: 0;
  }
  .logo {
    font-size: 40px;
    font-weight: 600;
    letter-spacing: -0.03em;
    background: linear-gradient(90deg, #3ddbb0, #8e7cf0, #f38bc2);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    animation: breathe 1.8s ease-in-out infinite alternate;
  }
  @keyframes breathe {
    from {
      opacity: 0.55;
      transform: scale(0.98);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
  .fatal {
    min-height: 100dvh;
  }
</style>
