<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fade, fly } from 'svelte/transition';

  let {
    open = $bindable(false),
    title = '',
    children,
    onclose,
  }: { open?: boolean; title?: string; children: Snippet; onclose?: () => void } = $props();

  function close() {
    open = false;
    onclose?.();
  }
</script>

{#if open}
  <div class="backdrop" transition:fade={{ duration: 180 }} onclick={close} role="presentation"></div>
  <div class="sheet" role="dialog" aria-modal="true" aria-label={title} transition:fly={{ y: 320, duration: 320 }}>
    <div class="grip"></div>
    {#if title}<h3>{title}</h3>{/if}
    {@render children()}
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(3, 5, 16, 0.62);
  }
  .sheet {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 41;
    max-width: 560px;
    margin: 0 auto;
    padding: 12px 20px calc(var(--safe-bottom) + 22px);
    background: linear-gradient(180deg, #161f4d 0%, #0e1536 100%);
    border: 1px solid var(--line-2);
    border-bottom: 0;
    border-radius: 28px 28px 0 0;
    box-shadow: 0 -20px 50px -20px rgba(0, 0, 0, 0.8);
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .grip {
    width: 42px;
    height: 5px;
    border-radius: 3px;
    background: var(--line-2);
    margin: 0 auto 4px;
  }
</style>
