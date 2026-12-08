<script lang="ts">
  let { input }: { input: HTMLInputElement | undefined } = $props();

  function insert(ch: string, e: PointerEvent) {
    e.preventDefault(); // keep focus (and the keyboard) on the input
    const el = input;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    el.setRangeText(ch, start, end, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.focus();
  }
</script>

<div class="keys" role="group" aria-label="Swedish letters">
  {#each ['å', 'ä', 'ö'] as ch (ch)}
    <button type="button" class="key sv" onpointerdown={(e) => insert(ch, e)} tabindex="-1">{ch}</button>
  {/each}
</div>

<style>
  .keys {
    display: flex;
    gap: 8px;
  }
  .key {
    width: 52px;
    height: 46px;
    border-radius: 13px;
    background: var(--glass-2);
    border: 1px solid var(--line);
    font-size: 22px;
    font-weight: 600;
    color: var(--text);
    transition:
      transform 0.1s,
      background 0.15s;
  }
  .key:active {
    transform: scale(0.92);
    background: var(--glass-3);
  }
</style>
