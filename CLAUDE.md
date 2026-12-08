# Norrsken – personal Swedish learning game

A PWA for one learner (fluent in English and German) on a Samsung phone, hosted on GitHub Pages at
`https://<user>.github.io/norrsken/`. Progress lives only in the phone's IndexedDB.

## Commands
- `npm run dev` – dev server (http://localhost:5173/norrsken/)
- `npm test` – Vitest unit tests (answer checking, FSRS, study clock, queue)
- `npm run validate` – content rules (must pass before every push; CI runs it)
- `npm run content` – build public/content + public/art from content-src
- `npm run build` – content + Vite production build (`npm run preview` to test the service worker)
- `npm run check` – svelte-check / TypeScript
- `node scripts/assemble-curriculum.mjs --freeze <n>` – re-plan levels after level n
- `node scripts/contact-sheet.mjs --level L008` – render a level's drawings for review

## Stack rules
- Svelte 5 **runes only** (`$state`, `$derived`, `$props`, `$effect`); no `export let`, no `$:`.
- TypeScript pinned to ~6.0 (svelte-check doesn't support 7). ts-fsrs pinned to 5.4.1 (6.x changed the API).
- Hash router (`#/level/L042/teach`). Never change the Vite `base`, the manifest `id`, the repo name or
  the IndexedDB name `norrsken-v1` – the installed app's data depends on them.
- Content IDs (word ids, pattern ids, sound ids) are listed in `content-src/ids.lock.json` and must never
  disappear: review cards reference them.

## Content
- `content-src/lexicon/ranked.jsonl` – the 3000 (+200 reserve) words by frequency (from Kelly, SVALex,
  OpenSubtitles; see `scripts/rank/` and `curation/`).
- `content-src/lexicon/details/<LEVEL>.jsonl` – forms, IPA, accent, cognates, example sentence per word.
- `content-src/lexicon/mnemonics/<LEVEL>.jsonl` – `{id, mnemonic:{kind, keyword, text}}` per word.
- `content-src/BATCH.md` – the exact recipe for writing word data, mnemonics, drawings and lessons.
- `content-src/art/words/<id>.svg` – one cartoon per word; style rules in `content-src/art/STYLE.md`.
- `content-src/pron/P1–P6.yaml`, `content-src/grammar/G01–G68.yaml` – authored lessons;
  `content-src/grammar/specs.yaml` – what each grammar lesson needs, introduces and unlocks.
- `content-src/curriculum.json` – generated level map (frozen for published levels).

### The rules the validator enforces
- Every Swedish word in a lesson must be taught at or before that level (or introduced by it).
- Every inflected form must be unlocked by a grammar lesson (no past tense before G21, no `huset` before G08…).
- Vocab levels have 15–20 words; every word needs forms (if it inflects), pronunciation, a mnemonic and a drawing.
- Annotate only when needed: `Var@var~where`, `[tycker om]@tycka_om`, `@name:Anna`, `skol+barn`.

### Exercises
Never multiple choice. Modes: speak, listen, read, type. Explanations compare Swedish with German first,
English where English is closer.

## Content batches
Each batch adds ~20 levels: write grammar lessons → mnemonics (cognates first, false-friend warnings) →
drawings → `npm run validate` → contact sheet review → push. The phone updates itself.
