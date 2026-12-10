# Teaching briefs for grammar lessons G21–G30

Format and style: `content-src/BATCH.md` §4–5, models `G03.yaml`, `G10.yaml`, `G11.yaml`, `pron/P1.yaml`.
Short, big, example-first: one idea per card, a `big:` slogan (≤ 10 words), then 3–6 examples.
German first where German helps, English where English is closer. Run
`node scripts/known-words.mjs <Gxx>` to see exactly which words and forms you may use, and
`npm run validate -- --only <Gxx>` until it reports 0 errors and 0 warnings.

Blind spots of the validator – check these yourself (the blind-spot checker flags most of them):
- **Past tense** is unlocked for every verb from G21, but taught in steps: G21 only **-ade** pasts
  (group 1); from G22 also **-de/-te/-dde** and the weak irregulars (*hade, gjorde, sa, visste, kunde,
  ville, satte, valde, sålde, la*); from G23 the strong ones (*var, kom, gick, såg, tog, fick, skrev, åt…*).
- **Supine** (*har ätit*) only from G24 – the validator blocks it before.
- **Subordinate clauses with an adverb** (*…att han inte kommer*) only from G27 (BIFF); before that,
  keep *att/om/när/eftersom/medan/innan* clauses free of *inte, aldrig, alltid, också, bara, ofta, kanske*.
- **Sentences that start with a subordinate clause** (*När jag kom hem, åt jag*) only from G28.
- **Relative som-clauses** (*mannen som bor här*) only from G29.
- **sig/sin** only from G30 (the validator blocks them before). Never let *hans/hennes/deras* point back
  to the clause's own subject – that needs *sin* (from G30 on, teach it instead).
- No comparatives (G31), no genitive -s (G34), no passive.

## G21 · Past tense I: -ade (level 47) – introduces igår, förra
- Group-1 verbs (present **-ar**) make the past with **-ade**: *pratar → pratade, jobbar → jobbade,
  väntar → väntade, älskar → älskade*. Like German **-te** (*machte, sagte*) and English **-ed**.
- **One form for everyone**: *jag/du/hon/vi/de pratade* – no *-test/-ten* like German.
- Time words: **igår** (*gestern*), **förra veckan / förra året** (*letzte Woche*), **för två dagar sedan**
  (*vor zwei Tagen* – *sedan* goes last, like English *ago*), *då* (then).
- V2 stays: *Igår jobbade jag.* Negation: *Jag pratade inte.* Question: *Pratade du med henne?*
- `hoppas → hoppades`: -s verbs keep the -s.
- Pattern: `past-ade`.

## G22 · Past tense II: -de, -te, -dde (level 49)
- Verbs with present **-er**: stem ends in a voiced sound → **-de** (*behöver → behövde, hör → hörde,
  ringer → ringde, glömmer → glömde, bygger → byggde*); in a voiceless sound (k, p, s, t) → **-te**
  (*köper → köpte, tänker → tänkte, läser → läste, hjälper → hjälpte, söker → sökte*).
  German does the same with one ending: *kaufte, hörte*.
- Short verbs ending in a vowel → **-dde**: *bor → bodde, tror → trodde, mår → mådde*.
- The everyday irregulars: *har → hade, gör → gjorde, säger → sa (sade), vet → visste, kan → kunde,
  vill → ville, lägger → la (lade)* – learn them as pairs (German *hatte, machte, sagte, wusste, konnte,
  wollte*).
- Pattern: `past-de-te`.

## G23 · Strong verbs (level 51)
- The vowel changes, **no ending** – exactly like German and English: *skriva – skrev* (*schreiben –
  schrieb*), *dricka – drack* (*trinken – trank, drink – drank*), *komma – kom* (*kam*), *se – såg* (*sah*),
  *ge – gav* (*gab*), *äta – åt* (*aß*), *sitta – satt* (*saß*), *ligga – låg* (*lag*), *stå – stod* (*stand*),
  *bli – blev* (*blieb*), *vara – var* (*war*), *finnas – fanns* (*fand sich*), *vinna – vann*.
- Odd ones: *gå – gick* (*ging*), *få – fick* (*fing* ~ got), *ta – tog*, *sova – sov*, *dö – dog*.
- Group them by vowel where it helps (*i → e*: skrev, blev; *i → a*: drack, vann, sprang).
- Pattern: `strong-past`.

## G24 · The perfect: always har (level 53) – introduces någonsin
- **har + supine** for everyone and every verb: *Jag har ätit. Hon har gått. Vi har varit där.* Never
  *är* – unlike German *ich bin gegangen*.
- The supine: group 1 **-at** (*pratat*), group 2 **-t** (*köpt, hört*), group 3 **-tt** (*bott*), strong
  **-it** (*skrivit, druckit, kommit, ätit, varit, blivit*; *sett, gått, fått, tagit, gett/givit, stått*).
- The supine comes **right after har**, not at the end: *Jag har ätit lunch* vs *Ich habe Mittag gegessen*.
  *inte* after har: *Jag har inte ätit.*
- When: experiences and results – *Har du någonsin varit i…?* (*Warst du schon mal…?*). With a finished
  time (*igår, förra veckan*) use the past: *Igår åt jag* – not *har ätit* (German would say *habe gegessen*).
- *hade + supine* (pluperfect) on one small card at most.
- Pattern: `perfect-har`.

## G25 · The future (level 55)
- **ska** + infinitive: plans, intentions (*Jag ska resa till…* – *Ich werde/will…*).
- **kommer att** + infinitive: predictions, what will happen (*Det kommer att bli bra*).
- **Present + time word**, just like German: *Jag jobbar imorgon* (*Morgen arbeite ich*).
- *blir* for future states: *Det blir kallt.*
- German *werden* is NOT *bli* here – *Ich werde fahren* = *Jag ska åka / kommer att åka*.
- Pattern: `future`.

## G26 · and, but, or, so (level 57)
- *och, men, eller* join main clauses with normal word order – like *und, aber, oder*.
- **för** = *denn* (because, main-clause order): *Jag stannar hemma, för jag är sjuk.*
- **så** = so (that's why): *Jag var trött, så jag gick hem.*
- **utan** = *sondern* after a negative: *inte idag utan imorgon* (*nicht heute, sondern morgen*).
  English needs *but* for both – Swedish, like German, splits *men/utan*.
- Pattern: `conjunctions`.

## G27 · Subordinate clauses and BIFF (level 59)
- After *att, om, när, eftersom, medan, innan, så att* the clause keeps **subject – verb** order –
  **the verb does NOT go to the end** (*…att han kommer idag* vs *…dass er heute kommt*).
- **BIFF**: *inte* (and *aldrig, alltid, också, bara, ofta, kanske*) goes **before** the verb in a
  subordinate clause: *…att han inte kommer*, *…eftersom jag aldrig dricker kaffe*. In a main clause it
  goes after: *Han kommer inte.*
- Show main vs subordinate side by side (table) – the one moving part is the adverb.
- Pattern: `biff`.

## G28 · Starting with a subordinate clause (level 61)
- The whole clause counts as **one** first element, so the main verb comes next and the subject after it
  – exactly German: *När jag kom hem, åt jag.* = *Als ich nach Hause kam, aß ich.*
- Same with *om* (*Om du vill, kan vi gå*), *eftersom*, *innan*, *medan*.
- English never inverts – follow German.
- Pattern: `sub-first`.

## G29 · Who, which, that: som (level 63)
- **som** = *der/die/das, welcher* = *who/which/that* – one word, no case, no gender:
  *mannen som bor här* (*der Mann, der hier wohnt*), *huset som ligger där*, *barnen som leker*.
- BIFF inside: *en film som jag inte har sett*.
- Object *som* can be dropped, like English: *boken (som) jag läser* (*the book I'm reading*).
- A preposition goes to the end: *huset som jag bor i* (*das Haus, in dem ich wohne*).
- Pattern: `som`.

## G30 · sig and sin (level 65) – introduces sig, sin
- Reflexive pronouns like German: *mig, dig, **sig**, oss, er, sig* = *mich, dich, sich, uns, euch, sich*:
  *Hon sätter sig* (*sie setzt sich*), *Han känner sig trött* (*er fühlt sich müde*), *De gifte sig*.
- **sin/sitt/sina** = his/her/their **own**, pointing back to the subject: *Han tar sin bil* (his own),
  *Han tar hans bil* (another man's!). German *seinen* can't tell them apart.
- *sin* agrees like *min*: *sin bil, sitt hus, sina barn*. Never in the subject itself: *Hans bil är ny.*
- Patterns: `reflexive`, `sin`.
