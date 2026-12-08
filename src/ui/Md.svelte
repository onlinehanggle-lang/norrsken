<script lang="ts">
  import { mdToHtml, inlineMd } from '../lib/md';
  import { speak } from '../lib/speech/tts';

  let { text, inline = false, class: cls = '' }: { text: string; inline?: boolean; class?: string } = $props();
  const html = $derived(inline ? inlineMd(text) : mdToHtml(text));

  function onclick(e: MouseEvent) {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-say]');
    if (el?.dataset.say) void speak(el.dataset.say);
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-say]');
    if (el?.dataset.say) {
      e.preventDefault();
      void speak(el.dataset.say);
    }
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions a11y_click_events_have_key_events -->
{#if inline}
  <span class="md {cls}" {onclick} {onkeydown}>{@html html}</span>
{:else}
  <div class="md {cls}" {onclick} {onkeydown}>{@html html}</div>
{/if}
