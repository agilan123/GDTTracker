# R4: Callout table

When the GD&T plugin returns a result, it shows up in the chat as a card: a
table with one row per callout, each feature control frame drawn as boxed cells
like on a drawing, the datums, and the reasoning when you open a row.

> **Stand-in result.** The engine isn't connected to the UI yet (R5), and
> Agilan's example result `contracts/fixtures/result.ctc1.json` doesn't exist
> yet. Until then, sending a STEP file shows a **sample** result from
> `ui/src/renderers/fixtures/result.ctc1.draft.json`, marked with an orange
> **Sample** badge. The reply also says "It isn't from your file". The sample
> follows the result format in the README (`gdt-result/0.1`), but its values
> are made up and not checked against NIST's CTC 1 drawing.

## In the chat

![A sample result in the conversation](img/r4-in-chat.png)

Attach a `.step` or `.stp` file and send. The reply carries the result card
under its text. A message without a STEP file gets a plain reply and no card.

## The card

| Light | Dark |
|---|---|
| ![Callout card, light, one row open](img/r4-card-light.png) | ![Callout card, dark, one row open](img/r4-card-dark.png) |

From top to bottom:

| Part | Shows | From the result |
|---|---|---|
| **Title** | Part name, plus the Sample badge for the stand-in | `part.name` |
| **Facts** | "8 callouts · 3 datums · mm · 120 faces" | `callouts`, `datums`, `part.units`, `part.faces` |
| **Datum strip** | Each datum letter, boxed, and the feature it sits on | `datums`, `features[].kind` |
| **Feature** | What the callout controls: "4 holes", "Plane · datum A" | `count`, `features` → `features[].kind` |
| **Size** | "Ø25 ±0.2", "Ø8.5 +0.1/0", or "—" for none | `size` |
| **Control** | The feature control frame, drawn as boxed cells | `frames[]` |
| **Datums** | Every datum the callout refers to | `frames[].datums` |
| **Detail** (click a row) | The rationale, rule, feature ids, the callout as text, and any warning for it | `rationale`, `rule`, `features`, `warnings` |
| **Notes** | General notes, such as "UNLESS OTHERWISE SPECIFIED…" | `notes` |
| **Warnings** | In orange; a warning tied to a callout also puts ⚠ on its row | `warnings` |
| **Footer** | The profile used and how many settings you changed (R3) | `profile.id`, `profile.overrides` |

## Feature control frames

![Frames close-up](img/r4-frames.png)

| In the result | Drawn as |
|---|---|
| `"characteristic": "position"` | ⌖ (all 14 ASME Y14.5 symbols: ⏤ ⏥ ○ ⌭ ⌒ ⌓ ∠ ⟂ ∥ ⌖ ◎ ⌯ ↗ ⌰). An unknown name is shown as words, so nothing is lost |
| `"zone": { "shape": "diameter", "value": 0.4 }` | Ø0.4 (`"width"` has no symbol) |
| `"modifier": "MMC"` / `"LMC"` | Ⓜ / Ⓛ after the tolerance. `"RFS"` or `null` shows nothing (RFS is the default in Y14.5-2018) |
| `"projected": 12` | Ⓟ12 after the tolerance |
| `"datums": ["A", "B", "C"]` | One box per datum |
| Two entries in `frames` | Two frames stacked, as in a composite position callout (C05 above) |

The text form of every callout, such as `4× Ø25 ±0.2 |⌖|Ø0.4Ⓜ|A|B|C|`, is
rebuilt from these parts. A unit test checks it matches the `text` field the
engine sends, for every callout in the sample.

## Using it

- **Click anywhere on a row** to open or close its detail. Rows also open from
  the keyboard: Tab to the row's button, then Enter or Space.
- **Expand all / Collapse all** opens or closes every row.
- **Copy** puts the whole result on the clipboard as plain text, one callout
  per line, ready to paste into a note or an email:

  ```
  nist_ctc_01.stp (mm)
  C01  |⏥|0.05|
  C04  4× Ø25 ±0.2 |⌖|Ø0.4Ⓜ|A|B|C|
  …
  UNLESS OTHERWISE SPECIFIED: ⌓ 1.6 ALL OVER |A|B|C|
  ```

- **New chat (⌘K)** clears the result with the rest of the conversation.

## Narrow windows

![Callout table on a phone-width window](img/r4-narrow.png)

On a narrow window, the table scrolls sideways inside its card. The page
itself never scrolls sideways.

## When something is wrong

| Case | What you see |
|---|---|
| A result the UI can't read: wrong version (`gdt-result/1.0`), no callouts list, a frame with no tolerance | A red line in place of the card, saying why, for example "Callout C04 has a frame with no tolerance value." The app doesn't crash |
| A result with no callouts | "No callouts. The engine found nothing to control on this part." |
| A plugin with no renderer the UI knows | "This app can't draw … results yet (needs …)" and the raw JSON under **Raw result** |
| Extra fields the UI doesn't know | Ignored, so the engine can add fields without breaking the UI |

The UI reads any `gdt-result/0.x`.

## How it plugs in

The GD&T manifest (`ui/plugins/gdt.json`) lists
`"renderers": ["callout-table", "part-viewer-3d"]`. The host keeps a list of
renderers it has. R4 adds `callout-table` to it, so a GD&T result uses the
table. `part-viewer-3d` comes with R6. Other plugins can reuse the table by
naming it in their manifest.

## For Agilan

When you write `contracts/result.schema.json` and the CTC 1 fixture, these are
the fields the table reads. Anything else is ignored.

| Required | Optional |
|---|---|
| `schema` (`gdt-result/0.x`), `part.name`, `callouts[].id`, `callouts[].frames[].characteristic`, `callouts[].frames[].zone.value` | `part.units`, `part.faces`, `profile.id`, `profile.overrides`, `features[].id/kind`, `datums[].label/feature`, `callouts[].count/size/rule/features/text/rationale`, `frames[].zone.shape/modifier/projected/datums`, `notes`, `warnings` |

Two proposals, written up in `contracts/CHANGES.md`:

1. **Warnings** may be a string or `{ "callout": "C05", "message": "…" }`, so the
   table can put ⚠ on the right row. A plain string that starts with a callout
   id (`"C05: …"`) is linked too.
2. **`frames[].projected`** (a number, the projected-zone height) for tapped
   holes. Carter's rule catalogue has a `projected` setting for them.

## Code

| Part | File |
|---|---|
| Reading and formatting a result (no React, unit tested) | `ui/src/renderers/result.ts` |
| The table | `ui/src/renderers/CalloutTable.tsx` |
| Renderer list | `ui/src/renderers/index.ts` |
| Result card and the raw-JSON fallback | `ui/src/components/ResultCard.tsx` |
| Sample result (stand-in) | `ui/src/renderers/fixtures/result.ctc1.draft.json`, `ui/src/renderers/samples.ts` |
| Tests | `ui/src/renderers/result.test.ts`, `ui/src/renderers/CalloutTable.test.tsx`, `ui/e2e/r4-callouts.spec.ts` |
