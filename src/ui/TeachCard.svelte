<script lang="ts">
  import type { TeachStep } from '../lib/content/types';
  import Md from './Md.svelte';
  import Icon from './Icon.svelte';
  import AudioButton from './AudioButton.svelte';
  import { settings } from '../lib/settings.svelte';
  import { speak } from '../lib/speech/tts';

  let { step }: { step: Exclude<TeachStep, { k: 'word' } | { k: 'practice' }> } = $props();
</script>

<article class="tc glass enter k-{step.k}">
  {#if step.k === 'rule'}
    <div class="rulehead"><Icon name="bulb" size={18} /> <h2 class="title">{step.title ?? 'Rule'}</h2></div>
  {:else if step.title}
    <h2 class="title">{step.title}</h2>
  {/if}
  {#if step.big && step.k !== 'sound'}<p class="big"><Md text={step.big} inline /></p>{/if}

  {#if step.k === 'text' || step.k === 'rule'}
    {#if step.md}<Md text={step.md} />{/if}
  {:else if step.k === 'compare'}
    {#if step.md}<Md text={step.md} />{/if}
    <div class="rows">
      {#each step.rows as r, i (i)}
        <div class="crow">
          <button class="svline" onclick={() => speak(r.sv)}>
            <span class="badge sv">SV</span><span class="sv">{r.sv}</span><Icon name="speaker" size={16} />
          </button>
          {#if r.de && settings.showGerman}<div class="line"><span class="badge de">DE</span><Md text={r.de} inline /></div>{/if}
          {#if r.en}<div class="line"><span class="badge en">EN</span><Md text={r.en} inline /></div>{/if}
          {#if r.note}<div class="cnote"><Md text={r.note} inline /></div>{/if}
        </div>
      {/each}
    </div>
  {:else if step.k === 'table'}
    {#if step.md}<Md text={step.md} />{/if}
    <div class="tablewrap">
      <table>
        <thead><tr>{#each step.head as h, i (i)}<th>{h}</th>{/each}</tr></thead>
        <tbody>
          {#each step.rows as row, i (i)}
            <tr>{#each row as cell, j (j)}<td><Md text={cell} inline /></td>{/each}</tr>
          {/each}
        </tbody>
      </table>
    </div>
  {:else if step.k === 'examples'}
    {#if step.md}<Md text={step.md} />{/if}
    <div class="rows">
      {#each step.items as ex, i (i)}
        <button class="ex" onclick={() => speak(ex.sv)}>
          <span class="sv exsv">{ex.sv}</span>
          <span class="muted"><Md text={ex.en} inline /></span>
          {#if ex.de && settings.showGerman}<span class="de"><Md text={ex.de} inline /></span>{/if}
        </button>
      {/each}
    </div>
  {:else if step.k === 'sound'}
    <div class="sound">
      <div class="letters sv">{step.letters}</div>
      {#if step.ipa}<div class="ipa num">[{step.ipa}]</div>{/if}
    </div>
    {#if step.big}<p class="big"><Md text={step.big} inline /></p>{/if}
    {#if step.md}<Md text={step.md} />{/if}
    {#if step.de && settings.showGerman}<div class="line"><span class="badge de">DE</span><Md text={step.de} inline /></div>{/if}
    {#if step.en}<div class="line"><span class="badge en">EN</span><Md text={step.en} inline /></div>{/if}
    <div class="soundwords">
      {#each step.examples as w, i (i)}
        <div class="sw">
          <AudioButton text={w.sv} size={40} />
          <div class="swt"><span class="sv">{w.sv}</span><span class="faint tiny">{w.en}</span></div>
        </div>
      {/each}
    </div>
  {/if}
</article>

<style>
  .tc {
    padding: 20px 18px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    border-radius: 26px;
  }
  .k-rule {
    border-color: rgba(142, 124, 240, 0.4);
    background: linear-gradient(160deg, rgba(142, 124, 240, 0.13), rgba(255, 255, 255, 0.03));
  }
  .rulehead {
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--violet);
  }
  .rulehead .title {
    color: var(--violet);
  }
  .title {
    font-size: 15px;
    font-weight: 650;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-2);
  }
  .big {
    margin: 0;
    font-family: var(--font-display);
    font-size: 28px;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.01em;
    color: #fff;
  }
  .big :global(.md) {
    font-size: inherit;
    line-height: inherit;
    color: inherit;
  }
  .big :global(strong) {
    font-weight: 700;
    color: var(--teal);
  }
  .tc > :global(.md) {
    font-size: 19px;
    line-height: 1.45;
  }
  .rows {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .crow {
    padding: 10px 14px;
    border-radius: 18px;
    background: var(--glass);
    border: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .svline {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 22px;
    font-weight: 650;
    text-align: left;
    color: #fff;
  }
  .svline :global(svg) {
    color: var(--teal);
    flex: none;
  }
  .line {
    display: flex;
    align-items: baseline;
    gap: 8px;
    font-size: 16px;
    color: var(--text-2);
  }
  .line :global(.md) {
    font-size: 16px;
    color: var(--text-2);
  }
  .cnote {
    font-size: 15px;
    color: var(--text-3);
  }
  .tablewrap {
    overflow-x: auto;
    border-radius: 16px;
    border: 1px solid var(--line);
  }
  table {
    border-collapse: collapse;
    width: 100%;
    font-size: 15.5px;
  }
  th {
    text-align: left;
    padding: 9px 10px;
    background: rgba(142, 124, 240, 0.12);
    color: var(--text-2);
    font-weight: 600;
    font-size: 13px;
    white-space: nowrap;
  }
  td {
    padding: 9px 10px;
    border-top: 1px solid var(--line);
  }
  /* The Swedish column stays on one line; German and English wrap on narrow phones. */
  td:first-child {
    white-space: nowrap;
  }
  .ex {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    padding: 12px 14px;
    border-radius: 16px;
    background: var(--glass);
    border-left: 3px solid var(--teal);
    text-align: left;
  }
  .exsv {
    font-size: 21px;
    font-weight: 650;
    color: #fff;
  }
  .de {
    color: var(--amber);
    font-size: 15.5px;
  }
  .sound {
    display: flex;
    align-items: baseline;
    gap: 14px;
    flex-wrap: wrap;
  }
  .letters {
    font-size: 44px;
    font-weight: 700;
    letter-spacing: -0.02em;
    background: linear-gradient(90deg, #5bc8f5, #8e7cf0);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
  }
  .ipa {
    font-size: 22px;
    color: var(--text-2);
  }
  .soundwords {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 8px;
  }
  .sw {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 16px;
    background: var(--glass);
    border: 1px solid var(--line);
  }
  .swt {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
    min-width: 0;
  }
  .swt .sv {
    font-size: 20px;
    font-weight: 600;
  }
</style>
