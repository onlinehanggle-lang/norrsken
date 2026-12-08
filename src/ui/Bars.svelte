<script lang="ts">
  // Small vertical bar chart; optional second stacked series.
  let {
    values,
    stack,
    labels = [],
    height = 120,
    color = 'var(--teal)',
    color2 = 'var(--violet)',
    highlightLast = false,
    format = (v: number) => String(Math.round(v)),
  }: {
    values: number[];
    stack?: number[];
    labels?: string[];
    height?: number;
    color?: string;
    color2?: string;
    highlightLast?: boolean;
    format?: (v: number) => string;
  } = $props();

  const totals = $derived(values.map((v, i) => v + (stack?.[i] ?? 0)));
  const max = $derived(Math.max(1, ...totals));
  let hover = $state<number | null>(null);
</script>

<div class="chart">
  <div class="bars" style:height="{height}px">
    {#each values as v, i (i)}
      {@const t = totals[i]}
      <button
        class="col"
        class:last={highlightLast && i === values.length - 1}
        onpointerenter={() => (hover = i)}
        onpointerleave={() => (hover = null)}
        onclick={() => (hover = hover === i ? null : i)}
        aria-label={`${labels[i] ?? ''} ${format(t)}`}
      >
        {#if stack}<span class="seg s2" style:height="{((stack[i] ?? 0) / max) * 100}%" style:background={color2}></span>{/if}
        <span class="seg" style:height="{(v / max) * 100}%" style:background={color}></span>
      </button>
    {/each}
  </div>
  {#if labels.length}
    <div class="labels">
      {#each labels as l, i (i)}<span>{l}</span>{/each}
    </div>
  {/if}
  {#if hover !== null}
    <div class="tip num">{labels[hover] ? `${labels[hover]} · ` : ''}{format(totals[hover])}</div>
  {/if}
</div>

<style>
  .chart {
    position: relative;
  }
  .bars {
    display: flex;
    align-items: flex-end;
    gap: 3px;
  }
  .col {
    flex: 1;
    height: 100%;
    display: flex;
    flex-direction: column-reverse;
    align-items: stretch;
    min-width: 2px;
    border-radius: 4px 4px 2px 2px;
    background: rgba(255, 255, 255, 0.035);
  }
  .seg {
    display: block;
    border-radius: 3px 3px 1px 1px;
    min-height: 0;
    transition: height 0.6s var(--ease-out);
  }
  .s2 {
    opacity: 0.9;
  }
  .col.last .seg {
    box-shadow: 0 0 12px currentColor;
  }
  .labels {
    display: flex;
    gap: 3px;
    margin-top: 6px;
  }
  .labels span {
    flex: 1;
    text-align: center;
    font-size: 10.5px;
    color: var(--text-3);
    overflow: hidden;
    white-space: nowrap;
  }
  .tip {
    position: absolute;
    top: -6px;
    right: 0;
    padding: 4px 8px;
    border-radius: 8px;
    background: rgba(22, 31, 77, 0.95);
    border: 1px solid var(--line-2);
    font-size: 12.5px;
  }
</style>
