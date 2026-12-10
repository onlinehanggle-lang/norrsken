# Teaching briefs for grammar lessons G38–G44

Format and style: `content-src/BATCH.md` §4–5, models `G03.yaml`, `G10.yaml`, `G11.yaml`, `G21.yaml`, `G31.yaml`.
Short, big, example-first: one idea per card, a `big:` slogan (≤ 10 words), then 3–6 examples.
German first where German helps, English where English is closer. Run
`node scripts/known-words.mjs <Gxx>` to see which words and forms you may use, and
`npm run validate -- --only <Gxx>` until it reports 0 errors and 0 warnings.

Blind spots of the validator – check these yourself:
- Genitive forms and definite superlatives are not in the word data: annotate them (`mammas@mamma`,
  `största@stor`). The same works for the special time forms of G40 (`måndags@maandag`, `somras@sommar`)
  and the spoken spellings of G44 (`dej@dig`, `dom@de`, `nåt@naagot`, `sen@sedan`).
- Parser trap: an annotation right before a full stop breaks (`…i måndags@maandag.` reads the id as
  `maandag.`). Keep annotated words away from the final full stop.
- No s-passive (G50), no participles (G52) – so no *Vi ses*, no *stängd*. *hans/hennes/deras* never point back to
  the clause's own subject.
- Each lesson may only use what earlier lessons taught: no *ont i* before G43, no spoken spellings before G44,
  no *för … sedan / om en vecka* before G40. `blindspots.mjs` flags them.
- Ambiguous forms: annotate `vår@vaar~spring` (the season), `Vart@vart`, `få@faa~few`, `lag@lag~team`.

## G38 · The pluperfect (level 88)
- **hade + supine** = *hatte + Partizip*, *had + participle*: *Jag hade ätit* (*ich hatte gegessen*),
  *Hon hade redan läst boken*.
- **Always hade** – also where German says *war*: *Han hade kommit* (*er war gekommen*), *Vi hade gått*
  (*wir waren gegangen*). Same as the perfect (*har kommit*, G24).
- Use: one past thing before another: *När jag kom, hade de redan ätit.* (*Als ich kam, hatten sie schon
  gegessen.*)
- Negation and questions as usual: *Jag hade inte sett filmen.* *Hade du hört det?*
- Contrast with *hade* + noun (had): *Jag hade en katt* vs *Jag hade köpt en katt*.
- Pattern: `pluperfect`.

## G39 · Would and if (level 91)
- **skulle + infinitive** = *würde* / *would*: *Det skulle vara kul* (*Das wäre lustig*), *Jag skulle gärna
  vilja ha kaffe* (*Ich hätte gern Kaffee*).
- Polite requests: *Skulle du kunna hjälpa mig?* (*Könntest du mir helfen?*)
- **Unreal if: om + plain past, then skulle**: *Om jag hade pengar, skulle jag köpa en båt.* (*Wenn ich Geld
  hätte, würde ich…*). Swedish needs no Konjunktiv: the if-clause uses the ordinary past (*hade, var, kunde*).
  *Om jag var du…* (*Wenn ich du wäre…*).
- Real vs unreal: *Om det regnar, stannar vi hemma* (likely) – *Om det regnade, skulle vi stanna hemma* (not now).
- Too late (one card): *Om jag hade vetat det, skulle jag ha kommit* (*hätte ich… wäre ich gekommen*) –
  *skulle ha* + supine.
- After the om-clause the verb comes next (G28's seats): *Om jag hade tid, skulle jag…*
- Pattern: `would`.

## G40 · Time expressions (level 94)
- **för … sedan** = *vor* / *ago*: *för två år sedan* (*vor zwei Jahren*), *för en vecka sedan*.
- **om** + time = *in* (still to come): *om en vecka* (*in einer Woche*), *om fem minuter*. Trap: German *in*
  → Swedish *om*, not *i*.
- **i** + time = *for* (how long it lasts): *Jag bodde där i två år* (*zwei Jahre lang*), *Vi har väntat i en timme*.
- **på** + time = *in* (how long it took): *Han läste boken på en dag* (*in einem Tag*); in negative sentences
  = *for*: *Jag har inte sett henne på länge* (*seit Langem nicht*).
- Days: **på måndag** (next Monday), **i måndags** (last Monday, `måndags@maandag`), **på måndagar** (every
  Monday). Same with the season you know: *i sommar* (this summer) – *i somras* (last summer, `somras@sommar`).
- *förra veckan* (last week), *nästa vecka* (next week), *varje dag*.
- Pattern: `time-expressions`.

## G41 · Sentence adverbs and where they go (level 97)
- Sentence adverbs: *inte, aldrig, alltid, kanske, också, bara, ofta, redan, gärna, nog* … (use the known ones).
- **Main clause: right after the verb**: *Jag dricker aldrig kaffe.* (*Ich trinke nie Kaffee.*)
- **Two verbs: after the first one**: *Jag har aldrig varit där.* *Hon kan inte komma.*
- **Inverted: verb – subject – adverb**: *Idag kommer han inte.* *Kommer du också?*
- **Short pronoun object**: it may slip before *inte*, just like German: *Jag ser honom inte* (*Ich sehe ihn
  nicht*) – *Jag känner henne inte*. A noun stays after: *Jag ser inte bilen*.
- Recap: in a subordinate clause the adverb comes **before** the verb (BIFF, G27): *…att han inte kommer*.
- Pattern: `sentence-adverbs`.

## G42 · Irregular adjectives (level 100)
- **liten** changes its body: *en liten bil – ett litet hus – små bilar – den lilla bilen – de små barnen*.
  Singular with *the* = *lilla*, plural = *små*. (German *klein* is regular.)
- **gammal → gamla**: the last vowel drops before -a: *gamla bilar, den gamla bilen* (never *gammala*). Same
  with the known ones among *enkel – enkla, vacker – vackra, säker – säkra*; *-en* adjectives: *öppen – öppet –
  öppna*, *vuxen – vuxna*.
- **-d / -t endings**: *röd – rött*, *god – gott*, *glad – glatt*, *ny – nytt*, *blå – blått*.
- **Never change**: *bra, kul, extra, rosa* (*ett rosa hus, rosa bilar*).
- **annan – annat – andra**: *en annan bil, ett annat hus, andra bilar*.
- Pattern: `irregular-adjectives`.

## G43 · Jobs and body parts (level 103)
- **Jobs without en/ett** – like German: *Hon är läkare* (*Sie ist Ärztin*), *Han är lärare*, *Jag är polis*.
  With an adjective the article comes back: *Hon är en bra läkare* (*eine gute Ärztin*).
- One form for women and men: *Hon är lärare* (no *-in*).
- **ha ont i + the body part**: *Jag har ont i huvudet* (*Ich habe Kopfschmerzen*), *ont i magen, ont i ryggen,
  ont i halsen, ont i tänderna*. *Det gör ont!* (*Es tut weh!*). Write `ont@ond`.
- **Your own body: the definite form, no min/din** – like German: *Han tvättar händerna* (*Er wäscht sich die
  Hände*; English *his hands*). *Jag har ont i foten* (not *min fot*).
- Patterns: `jobs`, `ont-i`.

## G44 · Spoken vs written Swedish (level 106)
- Written vs said: *de / dem* → **dom**; *mig, dig, sig* → **mej, dej, sej**; *något, någon, några* →
  **nåt, nån, nåra**; *sedan* → **sen**; *sade, lade* → **sa, la**; *vad* → **va**; *sådan* → **sån**.
- Spelling is old, speech moved on: Swedes write *mig* and say "mej" – read the spelling, say the sound.
- In chats and texts people often write the spoken form: *Ses sen!* is not possible yet (no s-forms) –
  use *Kom hit sen@sedan!*, *Vad gör dom@de?*
- In this app: typing uses the written form; speaking accepts both. So: spoken spellings only in teach cards
  and `read`/`listen` items; every `type`/`speak` answer uses the written form.
- Pattern: `spoken-forms` (written-form sentences; the cue says which spoken form you'd hear).
