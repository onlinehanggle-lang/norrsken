<script lang="ts">
  import type { Word } from '../lib/content/types';
  import AudioButton from './AudioButton.svelte';
  import Drawing from './Drawing.svelte';
  import Md from './Md.svelte';
  import { settings } from '../lib/settings.svelte';

  let { word, autoplay = true }: { word: Word; autoplay?: boolean } = $props();

  const POS: Record<string, string> = {
    noun: 'noun',
    verb: 'verb',
    adj: 'adjective',
    adv: 'adverb',
    pron: 'pronoun',
    det: 'determiner',
    prep: 'preposition',
    conj: 'conjunction',
    subj: 'subjunction',
    num: 'number',
    interj: 'interjection',
    particle: 'particle',
    phrase: 'phrase',
  };

  // Friendly labels for every kind of form, in teaching order.
  const ORDER: Record<string, [string, string][]> = {
    noun: [
      ['sgDef', 'the …'],
      ['pl', 'plural'],
      ['plDef', 'the …s'],
      ['gen', '…’s'],
    ],
    verb: [
      ['pres', 'now'],
      ['pret', 'past'],
      ['sup', 'has …'],
      ['imp', 'command'],
      ['presPart', '…ing'],
      ['pastPart', 'done (adj.)'],
    ],
    adj: [
      ['neu', 'ett-word'],
      ['pl', 'plural'],
      ['def', 'the … one'],
      ['comp', 'more'],
      ['sup', 'most'],
      ['supDef', 'the most'],
    ],
    other: [
      ['neu', 'ett-word'],
      ['pl', 'plural'],
      ['def', 'definite'],
      ['comp', 'more'],
      ['sup', 'most'],
      ['obj', 'object'],
      ['gen', 'possessive'],
    ],
  };

  const forms = $derived.by(() => {
    const f = word.forms ?? {};
    const order = ORDER[word.pos] ?? ORDER.other;
    const list = order.filter(([k]) => f[k]).map(([k, label]) => ({ label, value: f[k] }));
    // Adjectives without a separate definite form: the plural form is also the definite one.
    if (word.pos === 'adj' && !f.def) {
      const pl = list.find((x) => x.label === 'plural');
      if (pl) pl.label = 'plural · the …';
    }
    const known = new Set(order.map(([k]) => k));
    for (const [k, v] of Object.entries(f)) if (!known.has(k)) list.push({ label: k, value: v });
    return list;
  });

  const hook = $derived.by(() => {
    const kind = word.cognate?.kind;
    if (kind === 'false') return { label: 'False friend!', cls: 'false' };
    if (word.mnemonic?.kind === 'cognate' || kind === 'true') return { label: 'Looks familiar', cls: 'cognate' };
    if (kind === 'partial') return { label: 'Related', cls: 'cognate' };
    if (word.mnemonic?.kind === 'soundalike') return { label: 'Sounds like…', cls: 'sound' };
    return { label: 'Memory hook', cls: 'sound' };
  });

  const artSize = typeof window === 'undefined' ? 260 : Math.min(300, window.innerWidth - 76);
</script>

<article class="card glass">
  <header class="meta">
    <span class="badge sv num" title="Frequency rank">#{word.rank}</span>
    <span class="chip">{POS[word.pos] ?? word.pos}</span>
    {#if word.cefr}<span class="chip">{word.cefr}</span>{/if}
    {#if word.register === 'vulgar'}<span class="chip vulgar">vulgar</span>{/if}
    {#if word.register === 'colloquial'}<span class="chip">spoken</span>{/if}
  </header>

  <div class="head">
    <div class="word sv">{word.display}</div>
    <AudioButton text={word.display} {autoplay} withSlow />
  </div>

  {#if word.ipa || word.pron}
    <div class="pron">
      {#if word.ipa}<span class="num">/{word.ipa}/</span>{/if}
      {#if word.accent}<span class="acc" title="Word accent">accent {word.accent}</span>{/if}
      {#if word.pron}<span>{word.pron}</span>{/if}
    </div>
  {/if}

  <div class="meanings">
    <div class="mean"><span class="badge en">EN</span><span>{word.en}</span></div>
    {#if settings.showGerman && word.de}
      <div class="mean"><span class="badge de">DE</span><span>{word.de}</span></div>
    {/if}
  </div>

  {#if word.art || word.mnemonic}
    <div class="hook {hook.cls}">
      {#if word.art}
        <div class="art"><Drawing file={word.art} size={artSize} label={(word.mnemonic?.text ?? word.display).replace(/[*_[\]{}=]/g, '')} /></div>
      {/if}
      {#if word.mnemonic}
        <div class="caption">
          <div class="label">{hook.label}</div>
          <Md text={word.mnemonic.text} />
        </div>
      {/if}
    </div>
  {/if}

  {#if word.cognate?.kind === 'false' && word.cognate.note}
    <div class="warn"><Md text={word.cognate.note} /></div>
  {:else if word.cognate?.note}
    <div class="related"><span class="label">Word history</span><Md text={word.cognate.note} /></div>
  {/if}

  {#if forms.length}
    <div class="forms">
      {#each forms as f (f.label)}
        <div class="form">
          <span class="flabel">{f.label}</span>
          <Md text={`[[${f.value}]]`} inline class="fval" />
        </div>
      {/each}
    </div>
  {/if}

  {#if word.example}
    <div class="example">
      <Md text={`[[${word.example.sv}]]`} inline />
      <div class="muted small">{word.example.en}</div>
    </div>
  {/if}
</article>

<style>
  .card {
    padding: 18px 18px 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .vulgar {
    color: var(--coral);
    border-color: rgba(255, 107, 129, 0.35);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .word {
    font-size: clamp(34px, 10vw, 46px);
    font-weight: 600;
    line-height: 1.05;
    letter-spacing: -0.02em;
    background: linear-gradient(180deg, #ffffff 0%, #cfd6ff 100%);
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    word-break: break-word;
  }
  .pron {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    color: var(--text-2);
    font-size: 14.5px;
    margin-top: -6px;
  }
  .acc {
    color: var(--text-3);
  }
  .meanings {
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 18px;
  }
  .mean {
    display: flex;
    align-items: baseline;
    gap: 10px;
  }
  .hook {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 14px;
    border-radius: 22px;
    background: rgba(142, 124, 240, 0.07);
    border: 1px solid rgba(142, 124, 240, 0.2);
  }
  .hook.cognate {
    background: rgba(91, 200, 245, 0.07);
    border-color: rgba(91, 200, 245, 0.22);
  }
  .hook.false {
    background: rgba(255, 107, 129, 0.08);
    border-color: rgba(255, 107, 129, 0.3);
  }
  .caption {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .caption :global(.md) {
    font-size: 17px;
  }
  .warn {
    padding: 12px 14px;
    border-radius: 16px;
    background: rgba(255, 107, 129, 0.1);
    border: 1px solid rgba(255, 107, 129, 0.3);
    font-size: 15px;
  }
  .related {
    padding: 10px 14px;
    border-radius: 16px;
    background: rgba(91, 200, 245, 0.06);
    border: 1px solid rgba(91, 200, 245, 0.2);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .related :global(.md) {
    font-size: 15px;
    color: var(--text-2);
  }
  .forms {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
    gap: 8px;
  }
  .form {
    padding: 9px 12px;
    border-radius: 14px;
    background: var(--glass);
    border: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .flabel {
    font-size: 11.5px;
    color: var(--text-3);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-weight: 600;
  }
  .form :global(.say) {
    font-size: 17px;
    border: 0;
  }
  .example {
    padding: 12px 14px;
    border-radius: 16px;
    background: var(--glass);
    border-left: 3px solid var(--teal);
    font-size: 17px;
  }
</style>
