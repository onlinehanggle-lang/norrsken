<script lang="ts">
  import type { Grade } from '../lib/types';
  import { GRADE_LABELS } from '../lib/types';

  let {
    intervals,
    suggested,
    onrate,
  }: { intervals: Record<Grade, string>; suggested?: Grade; onrate: (g: Grade) => void } = $props();

  const grades: Grade[] = [1, 2, 3, 4];
  const cls: Record<Grade, string> = { 1: 'bad', 2: 'okay', 3: 'good', 4: 'great' };
</script>

<div class="bar">
  {#each grades as g (g)}
    <button class="rate {cls[g]}" class:sugg={suggested === g} onclick={() => onrate(g)}>
      <span class="lbl">{GRADE_LABELS[g]}</span>
      <span class="ivl num">{intervals[g]}</span>
    </button>
  {/each}
</div>

<style>
  .bar {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }
  .rate {
    min-height: 64px;
    border-radius: 18px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    border: 1.5px solid transparent;
    transition:
      transform 0.14s var(--ease-out),
      box-shadow 0.25s;
  }
  .rate:active {
    transform: scale(0.95);
  }
  .lbl {
    font-family: var(--font-display);
    font-weight: 650;
    font-size: 14.5px;
    line-height: 1.1;
    text-align: center;
  }
  .ivl {
    font-size: 12px;
    opacity: 0.8;
  }
  .bad {
    background: rgba(255, 107, 129, 0.13);
    color: #ff9aa9;
    border-color: rgba(255, 107, 129, 0.28);
  }
  .okay {
    background: rgba(255, 184, 107, 0.12);
    color: #ffc98f;
    border-color: rgba(255, 184, 107, 0.26);
  }
  .good {
    background: rgba(61, 219, 176, 0.13);
    color: #6ff0cb;
    border-color: rgba(61, 219, 176, 0.3);
  }
  .great {
    background: rgba(142, 124, 240, 0.15);
    color: #b9adff;
    border-color: rgba(142, 124, 240, 0.32);
  }
  .sugg {
    border-width: 2px;
    border-color: currentColor;
    box-shadow: 0 0 22px -4px currentColor;
  }
</style>
