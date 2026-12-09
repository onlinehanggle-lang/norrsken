# How to write content for a batch of levels

The learner is fluent in **English and German** and is learning Swedish. Every explanation and
mnemonic should lean on German first, English where English is closer. Tone: warm, clear, a bit
cheeky. Never multiple choice.

Look up which words a level has in `content-src/curriculum.json` (`levels[].words`) and the base
data of each word (rank, lemma, part of speech, gender, English, German) in
`content-src/lexicon/ranked.jsonl`. Word ids are stable – never invent or rename one.

---------------------------------------------------------------------------------------------
## 1. Word details → `content-src/lexicon/details/<LEVEL>.jsonl`

One JSON object per line, per word of the level:

```json
{"id":"hund","forms":{"sgDef":"hunden","pl":"hundar","plDef":"hundarna"},"cls":"n2","ipa":"hɵnd","accent":1,"pron":"short u, and a real d at the end","cognate":{"kind":"true","de":"Hund","en":"hound"}}
{"id":"vara","forms":{"pres":"är","pret":"var","sup":"varit","imp":"var"},"cls":"irr","ipa":"ˈvɑːra","accent":2,"cognate":{"kind":"partial","de":"war","en":"was","note":"Its past tense **var** is German *war*."}}
{"id":"glad","forms":{"neu":"glatt","pl":"glada","comp":"gladare","sup":"gladast"},"ipa":"ɡlɑːd","accent":1,"cognate":{"kind":"true","en":"glad","de":"glatt"}}
{"id":"rolig","forms":{"neu":"roligt","pl":"roliga","comp":"roligare","sup":"roligast"},"ipa":"ˈruːlɪɡ","accent":2,"cognate":{"kind":"false","de":"ruhig","note":"Looks like German *ruhig* (calm) – but **rolig** means *fun*!"}}
```

- **forms** (only standard written forms; alternatives separated by `, `):
  - noun: `sgDef` (the …), `pl`, `plDef` – omit `pl`/`plDef` for uncountables.
  - verb: `pres`, `pret`, `sup`, `imp` (+ `presPart`, `pastPart` when common).
  - adjective: `neu` (ett-form), `pl` (plural/definite), `comp`, `sup`; irregular ones also `def`
    (e.g. liten: neu litet, def lilla, pl små, comp mindre, sup minst).
  - other parts of speech: only if they really inflect (e.g. min: `{"neu":"mitt","pl":"mina"}`).
- **cls**: noun group n1–n5 (-or, -ar, -er, -r/-n, ∅), verb group v1 (-ar/-ade), v2a (-de), v2b (-te),
  v3 (-dde), v4/irr (strong or irregular); adjectives `reg`/`irr`. Optional for other words.
- **ipa**: broad IPA of the lemma (Central Standard Swedish). Use ɧ for the sj-sound, ɕ for tj,
  ʉ for long u, retroflexes ɖ ʈ ɳ ɭ ʂ. Long vowels with ː.
- **accent**: 1 or 2 for words of two or more syllables (accent 2 is the sing-song one).
- **pron**: optional plain-English pronunciation tip for tricky words (≤ 12 words).
- **cognate**: `kind` is `true` (same word), `partial` (related, a clear link), `false` (looks like a
  German/English word but means something else – add a `note` warning), or `none`.
- **example**: optional `{"sv","en"}` – ONLY if every word in it (and every form) is already taught
  at this level. Leave it out when unsure; early levels usually have none.

Double-check forms against your knowledge of Swedish grammar: class 1 verbs end -ar/-ade/-at,
class 2 -er/-de/-t or -te/-t, class 3 -r/-dde/-tt; strong verbs change vowel (skriva–skrev–skrivit).

---------------------------------------------------------------------------------------------
## 2. Mnemonics → `content-src/lexicon/mnemonics/<LEVEL>.jsonl`

```json
{"id":"hund","mnemonic":{"kind":"cognate","keyword":"Hund","text":"Same as German **Hund** – and English *hound*."}}
{"id":"troett","mnemonic":{"kind":"soundalike","keyword":"trot","text":"The horse *trotted* all day – now it's **trött**."}}
{"id":"rolig","mnemonic":{"kind":"soundalike","keyword":"rolling","text":"Rolling down a hill: **rolig**! (Not German *ruhig* – it means fun.)"}}
```

Priority:
1. **Cognate** – the word is (almost) the same in German or English: say so, and give the link
   (e.g. *bok ≈ Buch*, *dricka ≈ drink*, *veta ≈ wissen/wit*). Sound shifts that help: Swedish
   *sk* ≈ German *sch*, *tt/t* ≈ German *ss/z*, *v* ≈ *w*.
2. **False friend** – warn clearly (gift, rolig, glass, kiss, semester, fart, slut, öl…).
3. Otherwise a **sound-alike**: an English or German word/phrase that sounds like the *pronounced*
   Swedish word (check the IPA, not the spelling), tied to the meaning in one vivid, funny image.
   Cheeky or crude is welcome if it sticks ("Fuck it's a fan!").

Rules: `text` ≤ 22 words, the Swedish word in **bold**, keywords in *italics*, `kind` is
`cognate`, `soundalike` or `story`. Don't reuse a keyword used within ±300 ranks.

---------------------------------------------------------------------------------------------
## 3. Drawings → `content-src/art/words/<id>.svg`

Follow `content-src/art/STYLE.md` exactly and study the examples in `content-src/art/words/`
(hund.svg, hus.svg, troett.svg). The drawing shows the **mnemonic scene**: the meaning plus the hook.
The speech bubble holds the keyword (cognates: the German/English twin, e.g. "Hund!"; sound-alikes:
the sound-alike phrase, e.g. "trot trot…", or the Swedish word). Then run:

    node scripts/lint-art.mjs <id> <id> …
    node scripts/contact-sheet.mjs <id> <id> … --out data/derived/<LEVEL>-sheet.png

and **look at the PNG** (Read tool). Fix anything unclear, cramped or off-style before finishing.

---------------------------------------------------------------------------------------------
## 4. Grammar lessons → `content-src/grammar/Gxx.yaml`

See `content-src/grammar/G01.yaml` for the format. Rules:

- Explain through **German** first (*like German …*, *unlike German …*), English where closer.
- Every Swedish word in sentences, examples, tables and `[[…]]` spans must already be taught at that
  level (all words of earlier levels + the lesson's `introduces`), and every inflected form must be
  unlocked (see `unlocks` in `grammar/specs.yaml`). `npm run validate` checks this – make it pass.
- Teach steps: `text`, `rule`, `compare`, `table`, `examples`, `words`, `practice` (mini, 3–5 items).
- `practice`: 22–30 items mixing `type`, `speak`, `read`, `listen` (English prompt → Swedish for
  type/speak; Swedish → meaning for read/listen). Add `note` where a learner might trip.
- `patterns`: 1–3 SRS patterns per lesson, each with 10–20 sentences that force the pattern. Later
  lessons may add sentences to earlier patterns with `addSentences: { <patternId>: [...] }`.
- Accept common alternatives with `accept: [...]` and variant syntax: `(att) springa`, `dig|dej`.

---------------------------------------------------------------------------------------------
## 5. Lesson style – show, don't tell (grammar and pronunciation)

The learner wants **short, big, bold, example-first** lessons. Long text is the one thing to avoid.
`npm run validate` warns about every card that breaks these limits; a finished lesson has no style warnings.

- **One idea per card.** Split rather than add text.
- Every teaching card starts with a **`big:` line**: the rule in at most 10 words, shown large and bold.
  Write it like a slogan: `big: "Verb first. No helpers."`, `big: "**ett** words: **-et**. **en** words: **-en**."`
- Then **examples do the teaching**: `compare` rows, `examples` items, a small `table`, or sound
  `examples`. 3–6 examples per card; tap-to-hear Swedish first.
- `md` is optional: at most 1–2 short lines that the examples can't say. No paragraphs.
- Limits (checked): `big` ≤ 10 words · title + big + md ≤ 30 words · sentences ≤ 14 words ·
  `intro` ≤ 20 words · notes ≤ 12 words.
- Comparisons as tiny chips, not sentences: `= {de:Bist du müde?}`, `like {en:I can}`. German first
  where German is closer, English where English is closer.
- Titles: 1–4 words. Intros: one line saying what you'll be able to do (`"Ask yes/no questions. Verb first – like German."`).
- Cut: history, trivia, frequency claims, "you'll learn later", "great news", repetition of what a
  previous card said, and anything the practice doesn't need.
- Keep every teaching point the practice depends on – shorter, not thinner.
- See `content-src/grammar/G03.yaml` and `content-src/pron/P1.yaml` for the model.
