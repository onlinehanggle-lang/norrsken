# Teaching briefs for grammar lessons G11–G20

Format and style: `content-src/BATCH.md` §4–5, models `G03.yaml`, `G10.yaml`, `pron/P1.yaml`.
Short, big, example-first: one idea per card, a `big:` slogan (≤ 10 words), then 3–6 examples.
German first where German helps, English where English is closer. Run
`node scripts/known-words.mjs <Gxx>` to see exactly which words and forms you may use, and
`npm run validate -- --only <Gxx>` until it reports 0 errors and 0 warnings.

Blind spots of the validator – check these yourself:
- **Definite adjectives** (*den stora bilen*) only from G20. Before that, *stora* passes the validator
  because it is also the plural – don't use it in a definite phrase.
- **sin/sitt/sina** come in G30. Until then never write a sentence where *hans/hennes/deras* refer
  back to the subject of the same clause (*Han älskar hans fru* = another man's wife).
- No past tense, supine, comparatives in this batch (G21+).
- `ett` + adjective needs the **-t** form from G11 on: *ett stort hus*, *huset är stort*.

## G11 · Adjectives agree (level 27)
- Three forms: **en** word – bare (*en stor bil*), **ett** word – **+t** (*ett stort hus*), plural – **+a**
  (*stora bilar, stora hus*). Like German *ein großes Haus*, *große Häuser* – the ett-ending even
  sounds like the German *-es*.
- Unlike German, the adjective also agrees **after är**: *Bilen är stor. Huset är stort. Bilarna är
  stora.* (German: *Das Haus ist groß* – no ending.) This is the trap for a German speaker.
- Spelling tweaks: long vowel + t doubles: *ny – nytt, nya*; *d* + t → *tt*: *glad – glatt*,
  *god – gott*; already *-tt*: *trött – trött, trötta*; *rätt – rätt*.
- Irregular: *liten – litet – små*; *gammal – gammalt – gamla*; *egen – eget – egna*; *bra* never changes.
- *många* + plural adjective: *många nya bilar*.
- Patterns: `adj-agree` (attributive: en/ett/plural), `adj-after-vara` (predicative after är).

## G12 · My, your, our (level 29) – introduces min, din, hans, hennes, vår, er, deras
- **min/mitt/mina** follow the G11 rule: en-word *min bil*, ett-word *mitt hus*, plural *mina barn*.
  Same for *din/ditt/dina*, *vår/vårt/våra*, *er/ert/era* (= *euer*).
- **hans, hennes, deras** never change: *hans bil, hans hus, hans barn*.
- No end article after a possessive: *min bil* (never *min bilen*) – like *mein Auto*.
- Traps: German *ihr* splits into **hennes** (her) and **deras** (their); Swedish **er** = *euer*, not *her*.
- Present the words with `words:` steps.
- Pattern: `possessive`.

## G13 · Numbers, age and prices (level 31) – introduces 0–12, 20, 30, 100, 1000, krona, kosta
- 0–12 are German cousins (*drei – tre, acht – åtta, elf – elva, zwölf – tolv*). Say them as Swedes do:
  *sju* with the sj-sound, *tjugo* is said *tjugi*, *trettio* *tretti*.
- Compounds go **English order**: *tjugoett, trettiofem* – not *einundzwanzig*. Write compounds with
  the `tjugo+fem` annotation so the validator knows both parts.
- *en/ett* both mean one: *en krona, ett år*.
- Age: *Hur gammal är du? – Jag är tjugo (år).* = *Wie alt bist du?* No *years old* needed.
- Prices: *Vad kostar det? / Hur mycket kostar det? – Det kostar tjugo kronor.* krona → kronor.
- Digits are allowed in Swedish text, and the app matches typed digits and number words.
- Patterns: `numbers`, `age-price`.

## G14 · Me, you, him: object pronouns (level 33) – introduces mig, dig, honom, henne, oss, dem
- *mig, dig, honom, henne, oss, er, dem* = German *mich/mir, dich/dir, ihn/ihm, sie/ihr, uns, euch,
  sie/ihnen*. **One form for accusative and dative** – *Hon ser mig. Hon ger mig boken.*
- Said: *mig, dig* → *mej, dej*; *dem* → *dom* (same as *de*). *den, det* don't change.
- After prepositions too: *med mig, till dig, hos oss* (= *bei uns*), *utan dem*.
- Short object pronoun **before inte**, like German: *Jag ser honom inte.* (*Ich sehe ihn nicht.*)
- Pattern: `object-pronoun`.

## G15 · Can, want, must: modal verbs (level 35) – unlocks the infinitive
- *kan, vill, ska, måste, får, bör, behöver* + bare infinitive: *Jag kan komma.*
- The big one: **the infinitive does NOT go to the end**: *Jag kan prata svenska* – English order,
  not *Ich kann Schwedisch sprechen*.
- The infinitive is the dictionary form: *-a* (*prata, läsa*) or a short verb (*gå, se, ta, bo*).
- *inte* after the modal: *Jag kan inte komma.* Questions: *Kan du hjälpa mig?*
- Traps for Germans: *får inte* = *darf nicht* (mustn't), *behöver inte* = *muss nicht* (don't have to).
  *vill ha* = *möchte (haben)*: *Jag vill ha en bok.*
- *ska* = going to / plans: *Jag ska köpa en bil.* *brukar* + infinitive = usually: *Jag brukar läsa.*
- Pattern: `modal-inf`.

## G16 · att + infinitive (level 37)
- *att* = *zu* / *to*: *Det är svårt att lära sig svenska* (= *Es ist schwer, Schwedisch zu lernen*).
- **att + infinitive stay together, before the rest** – not *Schwedisch zu lernen*.
- After verbs of liking etc.: *Jag gillar att läsa. Jag älskar att …* (but modals: no att – G15!).
  Contrast table: *Jag vill läsa* vs *Jag gillar att läsa*.
- *Det är lätt/svårt/viktigt/bra att …*
- *för att* = *um … zu*: *Hon jobbar för att betala …*
- *att* is said *å* in speech.
- Pattern: `att-inf`.

## G17 · Where things are (level 39) – introduces bredvid, framför, bakom
- *i* = in, *på* = on/at, *under* = unter, *över* = über, *bakom* = hinter, *framför* = vor,
  *bredvid* = neben, *mellan* = zwischen, *vid* = an/bei, *hos* = bei (someone's place).
- **No case change** after prepositions: *i huset* for both *im Haus* and *ins Haus*.
- *på* where German says *auf/an/bei/in*: *på jobbet, på plats*.
- Where vs where to (like *hier/hierher*): *hemma – hem* (*zu Hause – nach Hause*), *ute – ut*
  (*draußen – hinaus*); *in i* = into: *Hon går in i huset.*
- Things stand/lie like in German: *Bilen står framför huset. Boken ligger på …*
- Pattern: `place`.

## G18 · Telling time and days (level 41) – introduces the days, halv, kvart, imorgon
- *Vad är klockan? – Den är tre.* / *Klockan är tre.*
- **halv tre = 2:30**, exactly *halb drei* (English speakers get it wrong – you won't).
- *kvart över tre* = *Viertel nach drei*, *kvart i tre* = *Viertel vor drei*; *fem över, tio i*.
- *klockan tre* = *um drei* – no preposition: *Jag kommer klockan tre.*
- Days are lowercase: *måndag*. *på måndag* = *am Montag* (coming); *på måndagar* = *montags*.
- *idag, imorgon*; *i kväll, i natt*; *nästa vecka*; *varje dag*.
- Patterns: `clock`, `days`.

## G19 · Commands: the imperative (level 43) – unlocks the imperative
- Imperative = present **minus -r** for -ar verbs and short verbs (*pratar → Prata!*, *går → Gå!*),
  present **minus -er** for -er verbs (*läser → Läs!*, *kommer → Kom!* – final m is written single).
- Like German *Komm! Lies!* – but **one form** for du, ni and *Sie*: *Kom!* = *komm/kommt/kommen Sie*.
- Negative: *Gör inte det! Glöm inte!* (inte after the verb).
- Softeners: *Snälla, vänta!* / *Vänta lite!* / *Kom, är du snäll.*
- *Var glad!* – the imperative of *vara* is *var*.
- Pattern: `imperative`.

## G20 · The big car: double definiteness (level 45) – unlocks definite adjectives
- *den stora bilen* = *der große Wagen*: article in front **and** ending on the noun – *the* twice.
  *det stora huset, de stora husen* (said *dom*).
- The adjective takes **-a** (like the plural): *den nya bilen, det nya huset*. *liten → lilla*:
  *den lilla bilen, det lilla huset, de små husen*. *gammal → gamla*.
- No adjective, no front article: *bilen* – not *den bilen* (that means *that car*).
- After a possessive: **-a** too, and no end article: *min nya bil, mitt gamla hus, hans stora rum*
  (= *mein neues Auto*).
- No front article with *hela, nästa*: *hela dagen, nästa vecka*.
- Patterns: `double-def`, `possessive-adj`; add sentences to `adj-agree` with `addSentences`.
