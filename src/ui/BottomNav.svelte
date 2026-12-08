<script lang="ts">
  import Icon from './Icon.svelte';
  import { router } from '../lib/router.svelte';
  import { app } from '../lib/app.svelte';
  import { haptic } from '../lib/feedback';

  const tabs = [
    { path: '/', name: 'home', icon: 'map', label: 'Path' },
    { path: '/train', name: 'train', icon: 'cards', label: 'Train' },
    { path: '/words', name: 'words', icon: 'book', label: 'Words' },
    { path: '/stats', name: 'stats', icon: 'chart', label: 'Stats' },
  ];

  function go(path: string) {
    haptic('tap');
    router.go(path);
  }
</script>

<nav class="nav" aria-label="Main">
  <div class="bar">
    {#each tabs as t (t.path)}
      {@const active = router.route.name === t.name || (t.name === 'words' && router.route.name === 'word')}
      <button class="tab" class:active onclick={() => go(t.path)} aria-current={active ? 'page' : undefined}>
        <span class="ic">
          <Icon name={t.icon} size={23} stroke={active ? 2.2 : 1.9} />
          {#if t.name === 'train' && app.dueCount > 0}
            <span class="dot num">{app.dueCount > 99 ? '99+' : app.dueCount}</span>
          {/if}
        </span>
        <span class="lbl">{t.label}</span>
      </button>
    {/each}
  </div>
</nav>

<style>
  .nav {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 20;
    padding: 0 14px calc(var(--safe-bottom) + 10px);
    pointer-events: none;
  }
  .bar {
    pointer-events: auto;
    max-width: 520px;
    margin: 0 auto;
    height: var(--nav-h);
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    background: rgba(12, 17, 46, 0.78);
    border: 1px solid var(--line);
    border-radius: 24px;
    backdrop-filter: blur(18px) saturate(140%);
    -webkit-backdrop-filter: blur(18px) saturate(140%);
    box-shadow: 0 18px 40px -18px rgba(0, 0, 0, 0.7);
  }
  .tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    color: var(--text-3);
    transition: color 0.2s;
    position: relative;
  }
  .tab.active {
    color: var(--text);
  }
  .tab.active::before {
    content: '';
    position: absolute;
    top: 7px;
    width: 46px;
    height: 34px;
    border-radius: 13px;
    background: radial-gradient(closest-side, rgba(61, 219, 176, 0.28), rgba(61, 219, 176, 0));
  }
  .ic {
    position: relative;
    display: grid;
    place-items: center;
  }
  .lbl {
    font-size: 11.5px;
    font-weight: 600;
    letter-spacing: 0.02em;
  }
  .dot {
    position: absolute;
    top: -6px;
    right: -14px;
    min-width: 20px;
    height: 18px;
    padding: 0 5px;
    border-radius: 9px;
    background: var(--teal);
    color: var(--teal-ink);
    font-size: 11px;
    font-weight: 700;
    display: grid;
    place-items: center;
  }
</style>
