<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';
  import { speak, onSpeakingChange } from '../lib/speech/tts';

  let {
    text,
    size = 52,
    autoplay = false,
    withSlow = false,
    big = false,
  }: { text: string; size?: number; autoplay?: boolean; withSlow?: boolean; big?: boolean } = $props();

  let playing = $state(false);
  let mine = false;

  onMount(() => {
    const off = onSpeakingChange((on) => {
      if (!on) {
        playing = false;
        mine = false;
      } else if (mine) playing = true;
    });
    if (autoplay) setTimeout(() => play(false), 250);
    return off;
  });

  function play(slow: boolean) {
    mine = true;
    playing = true;
    void speak(text, { slow });
  }
</script>

<div class="wrap" class:big>
  <button
    class="speak"
    class:playing
    style:width="{size}px"
    style:height="{size}px"
    onclick={() => play(false)}
    aria-label="Play Swedish audio"
  >
    <Icon name="speaker" size={Math.round(size * 0.46)} stroke={2.1} />
    {#if playing}<span class="ripple"></span>{/if}
  </button>
  {#if withSlow}
    <button class="slow" onclick={() => play(true)} aria-label="Play slowly">
      <Icon name="turtle" size={18} />
    </button>
  {/if}
</div>

<style>
  .wrap {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .speak {
    position: relative;
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: var(--teal-ink);
    background: linear-gradient(135deg, #5ff0c8, #2bc39b);
    box-shadow:
      0 8px 24px -8px rgba(61, 219, 176, 0.7),
      inset 0 1px 0 rgba(255, 255, 255, 0.4);
    transition: transform 0.15s var(--ease-out);
  }
  .speak:active {
    transform: scale(0.92);
  }
  .ripple {
    position: absolute;
    inset: -4px;
    border-radius: 50%;
    border: 2px solid rgba(61, 219, 176, 0.7);
    animation: ripple 1.1s ease-out infinite;
  }
  @keyframes ripple {
    from {
      transform: scale(0.95);
      opacity: 0.9;
    }
    to {
      transform: scale(1.45);
      opacity: 0;
    }
  }
  .slow {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--glass-2);
    border: 1px solid var(--line);
    color: var(--text-2);
  }
</style>
