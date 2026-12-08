<script lang="ts">
  import { loadArt } from '../lib/content/loader';

  let { file, size = 240, label = '' }: { file?: string; size?: number; label?: string } = $props();

  let svg = $state('');
  let failed = $state(false);

  $effect(() => {
    const f = file;
    svg = '';
    failed = false;
    if (!f) return;
    let alive = true;
    loadArt(f)
      .then((t) => {
        if (alive) svg = t;
      })
      .catch(() => {
        if (alive) failed = true;
      });
    return () => {
      alive = false;
    };
  });
</script>

<div class="frame" style:width="{size}px" style:height="{size}px" role="img" aria-label={label}>
  {#if svg}
    <div class="art pop">{@html svg}</div>
  {:else if failed || !file}
    <div class="empty" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="40" height="40"><path d="M12 2.8l2.3 6.9 6.9 2.3-6.9 2.3-2.3 6.9-2.3-6.9-6.9-2.3 6.9-2.3z" fill="currentColor" /></svg>
    </div>
  {:else}
    <div class="shimmer" aria-hidden="true"></div>
  {/if}
</div>

<style>
  .frame {
    position: relative;
    flex: none;
    border-radius: 28px;
    overflow: hidden;
    background:
      radial-gradient(70% 60% at 50% 42%, rgba(142, 124, 240, 0.22), rgba(142, 124, 240, 0) 70%),
      radial-gradient(60% 50% at 50% 100%, rgba(61, 219, 176, 0.14), rgba(61, 219, 176, 0) 70%),
      rgba(255, 255, 255, 0.035);
    border: 1px solid var(--line);
  }
  .art,
  .art :global(svg) {
    width: 100%;
    height: 100%;
    display: block;
  }
  .empty {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: rgba(255, 255, 255, 0.18);
  }
  .shimmer {
    position: absolute;
    inset: 0;
    background: linear-gradient(110deg, transparent 30%, rgba(255, 255, 255, 0.06) 50%, transparent 70%);
    background-size: 200% 100%;
    animation: sh 1.4s linear infinite;
  }
  @keyframes sh {
    from {
      background-position: 120% 0;
    }
    to {
      background-position: -80% 0;
    }
  }
</style>
