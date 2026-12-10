# Teaching briefs for grammar lessons G31–G37

Format and style: `content-src/BATCH.md` §4–5, models `G03.yaml`, `G10.yaml`, `G11.yaml`, `G21.yaml`.
Short, big, example-first: one idea per card, a `big:` slogan (≤ 10 words), then 3–6 examples.
German first where German helps, English where English is closer. Run
`node scripts/known-words.mjs <Gxx>` to see which words and forms you may use, and
`npm run validate -- --only <Gxx>` until it reports 0 errors and 0 warnings.

Blind spots of the validator – check these yourself:
- **Genitive -s** only from G34 (L076). Genitive forms are not in the word data: write them with an
  annotation, `mammas@mamma`, `bilens@bil`, names `@name:Annas`.
- **Definite superlatives** (*den största, det bästa*) are only listed for some words (*bästa*). Write the
  others with an annotation: `största@stor`, `äldsta@gammal`.
- No s-passive (G50), no participles (G52). *hans/hennes/deras* never point back to the clause's subject.
- Ambiguous forms: annotate `Vart@vart` (also the neuter of `var~each`), `få@faa~few`, `lag@lag~team`.

## G31 · Comparing: -are, -ast (level 67) – unlocks comparatives
- Most adjectives: **-are, -ast** – *snabb – snabbare – snabbast*, *varm – varmare – varmast*, *svår, lätt,
  rolig, ny*. Like German *-er, -st* (*schneller, am schnellsten*).
- Umlaut group, **-re, -st**: *stor – större – störst* (*größer*), *lång – längre – längst* (*länger*),
  *ung – yngre – yngst* (*jünger*), *hög – högre – högst*, *låg – lägre – lägst*.
- Irregular, German twins: *bra – bättre – bäst* (*gut – besser – best*), *gammal – äldre – äldst*
  (*älter*), *liten – mindre – minst*, *dålig – sämre – sämst*, *många – fler – flest*, *mycket – mer – mest*,
  *gärna – hellre – helst* (*lieber, am liebsten*).
- **än** = *als*/*than*: *Hon är äldre än jag.*
- Long adjectives (*intressant, fantastisk, speciell*) take **mer/mest** – like English *more/most*, unlike
  German *interessanter*.
- Superlative with *the*: *den största bilen*, *det bästa huset* (-a, like G20).
- Patterns: `comparative`, `superlative`.

## G32 · Adverbs, home and where to (level 70) – introduces vart, uppe, nere
- Swedish has **where** and **where to**, like *wo* / *wohin*: *Var är du? – Vart ska du?*
- Pairs: *här – hit* (*hier – hierher*), *där – dit* (*da – dorthin*), *hemma – hem* (*zu Hause – nach Hause*),
  *ute – ut* (*draußen – hinaus*), *inne – in* (*drinnen – hinein*), *uppe – upp* (*oben – hinauf*),
  *nere – ner* (*unten – hinunter*).
- Rule of thumb: moving (*gå, åka, komma, springa, flytta, resa*) → the short form; being (*vara, bo, stanna,
  sitta, ligga*) → the form with -e / *här, där*.
- English drops the difference (*where? here*) – follow German.
- Pattern: `where-to`.

## G33 · Someone, no one, all (level 73)
- *någon / något / några* agree like *en / ett / plural*: *någon bil, något hus, några bilar* (*jemand,
  etwas, einige*). *någon* = someone, *något* = something.
- *ingen / inget / inga*: *ingen bil, inget hus, inga bilar* (*kein*); *ingen* = nobody, *inget/ingenting* =
  nothing.
- **ingen can't come after a second verb**: *Jag har inte sett någon* (not *har sett ingen*); same in
  subordinate clauses (*…att jag inte har någon tid*). German says *niemanden gesehen* – Swedish splits it
  into *inte … någon*.
- *alla* = everyone / all (*alle*), *allt* = everything (*alles*); *alla barn* vs *alla barnen* (G10).
- Pattern: `someone-noone`.

## G34 · Anna's book: the genitive (level 76) – unlocks the genitive
- Add **-s**, no apostrophe – exactly German: *Annas bok* (*Annas Buch*), *mammas bil*, *pappas jobb*.
- Also on nouns with *the*: *bilens dörr* (the car's door), *husets tak*, *barnens rum*.
- After a genitive **no end article**: *Annas bok* (not *boken*); adjective takes -a: *mammas nya bil* (like
  *min nya bil*, G20).
- Name ending in -s: no extra s (*Lars bok*), like German *Klaus' Buch*.
- *Vems är boken?* = *Wessen Buch?* (write `Vems@vem`).
- Pattern: `genitive`.

## G35 · There is: det finns (level 79)
- **det finns** = *es gibt*, any noun, no case: *Det finns en affär här. Finns det kaffe? Det finns inga…*
  Past *det fanns*, perfect *det har funnits*.
- Where German says *da liegt/steht/sitzt*, Swedish does too: *Det ligger en bok på bordet. Det står en bil
  utanför.*
- *Det är* + noun is also common in speech (*Det är många här idag*) – show it, but drill *det finns*.
- Pattern: `det-finns`.

## G36 · Particle verbs (level 82) – introduces tycka om
- Verb + **stressed** particle = a new meaning: *tycka OM* (like), *gå UT*, *komma IHÅG*, *se UT*, *ge UPP*,
  *ta BORT*, *hålla MED*, *äta UPP*, *ta hand OM*.
- Like German separable verbs (*ausgehen*) – but the particle **never moves to the end**: *Jag går ut ikväll*,
  *…att jag går ut* (*dass ich ausgehe*), *Jag vill gå ut*. It stays right after the verb, before the object:
  *Ta bort den!*
- Stress changes meaning: *Vad tycker du om filmen?* (unstressed *om* = about: what do you think of it) vs
  *Jag tycker OM filmen* (I like it).
- Pattern: `particle-verbs`.

## G37 · lie, lay, sit, set, stand, put (level 85)
- Exactly German: *ligga – lägga* (*liegen – legen*), *sitta – sätta* (*sitzen – setzen*), *stå – ställa*
  (*stehen – stellen*). Being somewhere: strong verbs *ligger/låg, sitter/satt, står/stod*. Putting something
  there: weak verbs *lägger/la, sätter/satte, ställer/ställde*.
- Things lie, stand, sit like in German: books *ligger*, bottles *står*, a picture *sitter/hänger* on the wall.
- Reflexive: *lägga sig* (*sich hinlegen*), *sätta sig* (*sich setzen*), *ställa sig* (*sich stellen*).
- Pattern: `position-verbs`.
