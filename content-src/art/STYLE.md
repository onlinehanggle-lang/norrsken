# Norrsken drawing style

Every vocab word gets a small cartoon that shows its mnemonic. All drawings must look like they
come from the same hand. Reference parts to copy from: `content-src/art/components.svg`.

## Canvas
- `viewBox="0 0 256 256"`, no width/height attributes, **transparent background** (no full-size rect).
- The app shows the drawing on a dark navy card with a soft violet glow.
- Keep everything inside a 12 px safe margin.
- Start with the **glow disc** behind the subject and a **ground shadow** under it (see components).

## Look
- Flat cartoon, friendly and a bit cheeky. Big round heads, dot eyes, simple expressive mouths and brows.
- **Outlines** are a darker shade of the shape's own fill (never pure black), `stroke-width="3"`,
  details `2`. Always `stroke-linecap="round" stroke-linejoin="round"`.
- Fills come only from the palette below. Max 1 gradient (the glow). No filters, no blur, no images.
- One clear idea per drawing: the subject (the word's meaning) + the hook (what the mnemonic says).
- The **speech bubble** holds the key word or short phrase (≤ 18 characters), font
  `font-family="Space Grotesk Variable, Space Grotesk, sans-serif" font-weight="700"`, 18–26 px,
  fill `#1B1F3B`, on a white bubble with outline `#AEB6D9`.
- The full mnemonic sentence is NOT in the drawing – the app shows it as a caption.

## Palette (fill → outline)
| name     | fill      | outline   |
|----------|-----------|-----------|
| teal     | `#3DDBB0` | `#1E8F70` |
| violet   | `#8E7CF0` | `#5A47B8` |
| pink     | `#F38BC2` | `#B0538A` |
| sky      | `#5BC8F5` | `#2A86B5` |
| gold     | `#FFD66B` | `#C79A2E` |
| coral    | `#FF6B81` | `#B83A50` |
| green    | `#6BCB77` | `#3A8A45` |
| wood     | `#C98B4A` | `#8A5A2A` |
| cream    | `#FFF4E0` | `#C9B48F` |
| white    | `#FFFFFF` | `#AEB6D9` |
| grey     | `#B8C0E0` | `#7680A8` |
| night    | `#2A3366` | `#1B1F3B` |
| skin 1   | `#F6CFA8` | `#B5835A` |
| skin 2   | `#D9A273` | `#9A6A40` |
| skin 3   | `#9C6440` | `#5E3A22` |
| hair dk  | `#3B2A20` | `#22160F` |
| hair bl  | `#F2CF6B` | `#B08F2E` |
| hair red | `#D9653B` | `#8F3A1C` |
| eyes/ink | `#1B1F3B` | –         |

## Recurring cast (keep them consistent)
- **Alva** – woman, blond bob (hair bl), teal sweater, skin 1.
- **Omar** – man, short dark hair (hair dk), violet hoodie, skin 2.
- **Kim** – kid, red hair in two buns (hair red), gold t-shirt, skin 1.
- **Nils** – older man, grey hair and beard (grey), sky cardigan, skin 1.
- **Elsa the moose** – the Norrsken mascot: brown (wood), big friendly nose, small antlers.

## Budget
- ≤ 60 elements, ≤ 4 KB before optimisation is the target; 8 KB is the hard limit.
- Coordinates with at most 1 decimal.

## Checklist
1. Would a learner understand the scene without the caption? Is the hook visible?
2. Is the bubble text short and readable?
3. Palette colours only, outlines in the darker shade, stroke widths 3/2?
4. Nothing touches the edge; glow disc and ground shadow present?
