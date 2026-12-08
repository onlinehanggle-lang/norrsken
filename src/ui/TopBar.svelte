<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  let {
    title = '',
    icon = 'back',
    onback,
    right,
  }: { title?: string; icon?: 'back' | 'x'; onback: () => void; right?: Snippet } = $props();
</script>

<header class="top">
  <button class="icon-btn" onclick={onback} aria-label={icon === 'x' ? 'Close' : 'Back'}>
    <Icon name={icon} size={22} />
  </button>
  <div class="title">{title}</div>
  <div class="right">{@render right?.()}</div>
</header>

<style>
  .top {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 48px;
    margin-bottom: 14px;
  }
  .title {
    flex: 1;
    font-family: var(--font-display);
    font-weight: 600;
    font-size: 16px;
    color: var(--text-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .right {
    display: flex;
    gap: 8px;
    align-items: center;
  }
</style>
