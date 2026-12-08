<script lang="ts">
  import { fly } from 'svelte/transition';
  import { toasts } from '../lib/toast.svelte';
</script>

<div class="toasts" aria-live="polite">
  {#each toasts as t (t.id)}
    <div class="toast" transition:fly={{ y: -24, duration: 260 }}>{t.text}</div>
  {/each}
</div>

<style>
  .toasts {
    position: fixed;
    top: calc(var(--safe-top) + 12px);
    left: 0;
    right: 0;
    z-index: 60;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    pointer-events: none;
    padding: 0 16px;
  }
  .toast {
    max-width: 520px;
    padding: 12px 16px;
    border-radius: 16px;
    background: rgba(22, 31, 77, 0.95);
    border: 1px solid var(--line-2);
    box-shadow: 0 12px 30px -10px rgba(0, 0, 0, 0.7);
    font-size: 15px;
  }
</style>
