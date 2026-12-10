# Teaching briefs for grammar lessons G45–G50

Format and style: `content-src/BATCH.md` §4–5, models `G03.yaml`, `G10.yaml`, `G31.yaml`, `G39.yaml`, `G44.yaml`.
Short, big, example-first: one idea per card, a `big:` slogan (≤ 10 words), then 3–6 examples.
German first where German helps, English where English is closer. Run
`node scripts/known-words.mjs <Gxx>` to see which words and forms you may use, and
`npm run validate -- --only <Gxx>` until it reports 0 errors and 0 warnings.

Blind spots of the validator – check these yourself:
- **s-forms of ordinary verbs are not in the word data.** Annotate them to the base verb: `ses@se`,
  `hörs@hoera`, `träffas@traeffa`, `möts@moeta`, `byggs@bygga`, `skrevs@skriva`. Reciprocal forms (*Vi ses!*) only
  from G49, the passive only from G50. Deponents with their own entry (*hoppas, finnas, lyckas, minnas, slåss,
  trivas, andas*) need no annotation.
- Annotated words, genitives (`mammas@mamma`) and compounds (`tjugo+fjärde`) never go right before the final
  full stop (parser trap), and never inside `[[…]]`, table cells, titles, `big` or `md`.
- **No digits in Swedish answers** – the app can't accept typed digits. Write numbers and dates as words
  (*den tredje maj*); digits are fine in English/German prose and notes.
- No participles (G52). *hans/hennes/deras* never point back to the clause's own subject.
- `blindspots.mjs <Gxx>` flags s-forms before their lesson and digits.

## G45 · Dates and ordinals (level 109) – introduces fylla år, datum, född, födelsedag
- **den + ordinal + month**: *den tredje maj* (*der dritte Mai*), *Idag är det den tionde december.* Answer to
  *När?* also *den …*: *När fyller du år? – Den sjunde juni.* (*am siebten Juni*).
- **Months and weekdays are lower case** in Swedish (*maj, måndag*) – German capitalises them.
- *Vilket datum är det idag?* (*Welches Datum ist heute?*). Ordinals 1–10 are known; higher dates are compounds:
  *den tjugofjärde december* – write `tjugo+fjärde`.
- *fylla år* = have a birthday: *Jag fyller år i maj* (*Ich habe im Mai Geburtstag*); *Hon fyller tio* (*sie wird
  zehn*). *Grattis på födelsedagen!* (*Alles Gute zum Geburtstag!*). *Jag är född i juni* (*Ich bin im Juni
  geboren*) – years only in prose (Swedes say *nittonhundranittio*, *tjugohundratjugosex*).
- Prose note: Swedes write dates as 2026-12-10 (year first) or 10/12 (day/month).
- Pattern: `dates`.

## G46 · Polite requests (level 112)
- **No word for "bitte"**: politeness comes from the question and a *tack*: *En kaffe, tack.* (*Einen Kaffee, bitte.*)
- **Kan jag få …?** – the standard way to ask or order: *Kan jag få en kaffe?* (*Kann ich einen Kaffee bekommen?*)
- **Skulle du kunna …?** = *Könntest du …?* (G39): *Skulle du kunna hjälpa mig?* **Får jag …?** = *Darf ich …?*:
  *Får jag sitta här?* **Jag skulle vilja …** = *Ich hätte gern / ich möchte*.
- Between friends *Kan du …?* / *Vill du …?* is fine; *Skulle du kunna* is the extra-polite one.
- Thanks and answers: *Tack så mycket* / *Tusen tack* – *Varsågod* (here you are) – *Ingen orsak* (*Keine Ursache*).
  *Ursäkta* to get attention.
- Pattern: `polite-requests`.

## G47 · Short answers (level 115)
- Swedish echoes the verb, like English *Yes, I do*: *Talar du svenska? – Ja, det gör jag.*
- **det + verb + subject**: with *vara, ha* and modal verbs repeat that verb: *Är du trött? – Ja, det är jag.*
  *Har du tid? – Nej, det har jag inte.* *Kan du simma? – Ja, det kan jag.* Every other verb takes **göra**:
  *Bor du här? – Ja, det gör jag.* Past: *Kom hon? – Ja, det gjorde hon.*
- *inte* at the end: *Nej, det gör jag inte.*
- **jo** after a negative question = German *doch*: *Kommer du inte? – Jo!* / *Jo, det gör jag.*
- Pattern: `short-answers`.

## G48 · ju, väl, nog, då (level 118)
- Little words that colour a sentence, like German *ja, doch, wohl, denn*. They sit right after the verb (G41).
- **ju** = *ja* (as we both know): *Du vet ju det.* (*Du weißt das ja.*)
- **väl** = *doch, oder?* (hoping you agree – same gloss as in G41): *Du kommer väl?* (*Du kommst doch, oder?*);
  also *I suppose*: *Det är väl okej.*
- **nog** = *wohl* (probably): *Han kommer nog snart.* (*Er kommt wohl bald.*)
- **då** = *denn / dann* in questions and urging: *Vad gör du då?* (*Was machst du denn?*), *Kom då!* (*Komm schon!*)
- Pattern: `modal-particles`.

## G49 · Verbs ending in -s (level 121) – introduces trivas, andas
- Some verbs always end in -s: *hoppas* (*hoffen*), *finnas* (*es gibt*), *lyckas* (*gelingen*), *minnas*
  (*sich erinnern*), *trivas* (*sich wohlfühlen*), *andas* (*atmen*), *slåss* (*sich prügeln*). Present = the -s form:
  *Jag hoppas det.* Past *hoppades*, supine *hoppats*. German often needs *sich* where Swedish adds -s.
- **-s = each other** on an ordinary verb: *Vi ses!* (*Wir sehen uns!*), *Vi hörs!* (*Wir hören voneinander!*),
  *De träffas varje dag.* (*Sie treffen sich jeden Tag.*), *Vi möts vid stationen.* Annotate: `ses@se`, `hörs@hoera`,
  `träffas@traeffa`, `möts@moeta`. Forms: *träffas – träffades – träffats*, *ses – sågs – setts*.
- Pattern: `s-verbs`.

## G50 · The s-passive (level 126) – unlocks the s-passive
- **-s makes the passive**, like German *wird + Partizip*: *Huset byggs.* (*Das Haus wird gebaut.*)
- Present: **-r → -s** (*bygger → byggs*, *skriver → skrivs*); stems ending in -s add -es (*läser → läses*).
  Past: *byggdes, skrevs, lästes*. After a modal verb: **-as** (*Dörren måste stängas* – *muss geschlossen werden*;
  *Det kan göras*).
- **av** = *von*: *Kakan åts av Elsa.* (*Der Kuchen wurde von Elsa gegessen.*)
- Everyday set phrases: *Det sägs att …* (*Man sagt, dass …*), *Det behövs mer tid.*
- Annotate every passive form: `byggs@bygga`, `åts@aeta`, `stängas@staenga`.
- Pattern: `s-passive`.
