# How the UI works: a step-by-step walkthrough

This follows one user from opening the app to reading GD&T callouts. At each
step it says **what you see**, **what happens in the code**, and **why it was
built that way**. It covers R1 to R4 and the switch to Carter's profile schema
(R3-profile). The per-task pages ([R1](R1-app-shell.md), [R2](R2-plugins.md),
[R3](R3-settings.md), [R4](R4-callouts.md)) have more detail on each part.

## The big picture

```
 ui/plugins/gdt.json ──► plugin registry ──► sidebar: toggle + settings form
   (manifest, R2)          (R2)                 built from contracts/profile.schema.json
                                                (R3, Carter's C2)
                                                       │ only your changes
                                                       ▼ (JSON Merge Patch)
 you: STEP file + message ──► file checks (R1) ──► send ──► [R5: chat model calls
                                                            generate_gdt → Agilan's
                                                            engine /v1/analyze]
                                                                  │ result JSON
                                                                  ▼ (gdt-result/0.x)
                                           result card ◄── renderer registry (R4)
                                           callout table
```

One rule runs through all of it: **the host app has no GD&T code.** Everything
GD&T-specific comes from three files other people own or that describe the
plugin: the manifest (`ui/plugins/gdt.json`), Carter's profile schema, and
Agilan's result format. A second plugin, say tolerance stack-up, would be
another manifest, with no changes to the app.

Two parts are stand-ins until other tasks land, and both are labelled in the app:

| Stand-in | Until |
|---|---|
| Replies are placeholders | R5 (chat model) |
| Results are a sample for NIST CTC 1, marked **Sample** | A5 (Agilan's HTTP API) and R5 |

---

## Step 1: Open the app

![First screen](img/r1-empty-light.png)

**You see** a headline, a drop card that says which files are accepted
(`.step .stp`), three suggested prompts, and the sidebar.

**In the code** (`ui/src/plugins/discover.ts`, `registry.ts`):
1. At build time, Vite bundles every `ui/plugins/*.json` file.
2. `loadManifests` checks each one against `contracts/plugin.schema.json` with
   Ajv (a JSON Schema validator). A broken file goes into an error box in the
   sidebar; the rest still load.
3. The accepted file types and the suggested prompts are collected from the
   **enabled** plugins. The drop card and file picker use that list.

**Why:** the first screen tells you what the app can do right now, and that
depends only on which plugins are on. A typo in one manifest can't take down
the app.

## Step 2: Choose plugins

![Plugins and an error](img/r2-plugins-and-error.png)

**You see** a switch per plugin. Turning GD&T off hides its settings, empties
the accepted file types and disables the drop card.

**In the code** (`ui/src/plugins/persist.ts`): your choice is saved in
`localStorage` under `gdttracker.disabledPlugins`, as a list of the plugins
you turned **off**.

**Why save the "off" list:** a plugin added later starts **on**, instead of
being hidden because it wasn't in an old "on" list.

## Step 3: Check the settings

![Key settings](img/r3-key-light.png)

**You see** cards (Inspection, Datums, Dimensions and features, Holes,
Everything else) with the 11 settings a normal user changes. The **Advanced**
switch shows all 85.

**In the code** (`ui/src/settings/fields.ts`):
1. The manifest's `settings_schema` points at `contracts/profile.schema.json`,
   which Carter wrote (C2).
2. `buildFields` walks the schema. Each setting becomes a control from its
   type: boolean → switch, a short list of options → buttons, a longer list →
   dropdown, number → number box with its unit, text → text box, anything
   else → a JSON box.
3. `"x-level": "key"` or `"advanced"` decides whether a setting shows by
   default. A setting inherits it from its group, and **anything unmarked is
   advanced**, so a forgotten mark never clutters the main screen.
4. `"readOnly"` and `"const"` fields (the profile's id, standard and units) are
   identity, not settings, so they aren't shown.

**Why generate the form:** Carter owns which settings exist, their limits and
their labels. When he changes the schema, the form changes with it, with no UI
code. That's how his 85 settings appeared without anyone writing 85 rows.

**Why lengths say `in`:** Carter's lengths are marked `"x-unit": "in/mm"`,
meaning "whatever unit this profile is in". The form reads the profile's
`units` and shows `in` or `mm`. Values are never converted; an inch profile
and an mm profile each hold their own numbers.

## Step 4: Change a setting

![Changed settings and an error](img/r3-changed.png)

**You see** a blue dot on each changed setting (click it to reset that one),
"3 changed" with a Reset button, and errors in plain words under the row.

**In the code** (`ui/src/settings/values.ts`, `validate.ts`):
1. The form starts from the schema's defaults.
2. When you change something, the form computes the **difference** from the
   defaults: only what you changed. That's what gets saved
   (`gdttracker.overrides`) and, later, sent.
3. The defaults plus your changes are validated against the schema with Ajv.
   Each error is turned into a short sentence and shown on the setting it's
   about.

**Why save only the differences:** the README layers profiles with JSON Merge
Patch (RFC 7386): base standard, then shop overrides, then **your** changes.
If the base profile is updated, your unchanged settings follow it. Changing a
value back to its default removes it from your changes, so "3 changed" is
always true.

**Why rewrite the error messages:** Ajv says things like `must match "else"
schema`. Carter's schema has rules like "zero tolerance only at MMC or LMC":

![A conditional rule](img/r3-holes-rule.png)

Here clearance holes are set to 0 at RFS. The form shows **"Must be more than
0"** on the tolerance and hides the `else` message, which only says a branch
failed. A modifier a control can't take says **"Must be RFS here"**.

## Step 5: Settings that are blank on purpose

![Manual callout on A](img/r3-manual-a.png)

**You see** "Not set" in dropdowns and "—" in number boxes for settings with
no default.

**In the code** (`ui/src/components/SettingsPanel.tsx`): a setting with no
`default` gets a "Not set" choice, and emptying its box removes your change
instead of flagging an error. Long options (Flatness / Straightness /
Cylindricity) use a dropdown; buttons are only used when the options fit
beside the label (3 or fewer, 18 characters in all).

**Why:** Carter left some settings blank on purpose ("blank: use the default
hole tolerance") or for C3 to fill. If the dropdown showed its first option,
it would look chosen when it isn't.

## Step 6: See exactly what will be sent

![Advanced settings](img/r3-advanced.png)

**You see**, at the bottom of the advanced view, "Sent to the plugin": the
JSON of your changes.

**Why:** it's the same object R5 will send to Agilan's engine as `overrides`,
so anyone can check what the engine receives without reading code.

## Step 7: Attach a part

![Rejected files](img/r1-rejected.png)

**You see** the file as a chip in the message box, or a notice above the box
that lists each rejected file and why.

**In the code** (`validateFile` in `ui/src/plugins/registry.ts`), in order:
1. The extension must be one an enabled plugin accepts.
2. The file must not be empty.
3. It must be under the plugin's size limit (50 MB by default).
4. Its first bytes must match the plugin's `signature`. A STEP file starts with
   `ISO-10303-21`. A byte-order mark and spaces before it are ignored.

**Why check the first bytes:** a `.step` name doesn't make a STEP file. The UI
catches the obvious cases in milliseconds; the engine stays the real gate.

## Step 8: Send

![Thinking](img/r1-thinking.png)

**You see** your message, typing dots, and a Stop button (Esc also stops).

**In the code** (`ui/src/App.tsx`, `placeholder.ts`): for now, a timer stands
in for the assistant. If a STEP file was sent and a plugin that accepts it has
a renderer and a sample, the reply carries that sample result.

**What R5 changes:** the message goes to the chat model with each enabled
plugin's `tool` (GD&T's is `generate_gdt`). The model calls the tool, the UI
posts the file, `profile_id` and your **overrides from step 6** to Agilan's
`/v1/analyze`, and the engine's result comes back into the chat. The model can
explain callouts but **never writes tolerance values**; every number comes from
the engine.

## Step 9: Read the callouts

![Callout card](img/r4-card-light.png)

**You see** a card: part name, facts ("8 callouts · 3 datums · mm · 120
faces"), the datums, and one row per callout with what it controls, its size,
its feature control frame drawn as boxed cells, and its datums. ⚠ marks a row
with a warning.

**In the code** (`ui/src/renderers/`):
1. The GD&T manifest lists `"renderers": ["callout-table", "part-viewer-3d"]`.
   The host has `callout-table` (R4), so GD&T results use it. A plugin whose
   renderer the host doesn't have yet gets its raw JSON instead.
2. `parseResult` checks only the fields the table needs: version
   `gdt-result/0.x`, part name, and for each callout an id and frames with a
   characteristic and a tolerance. Unknown fields are ignored. A bad result
   shows a sentence such as "Callout C04 has a frame with no tolerance value",
   never a crash.
3. Each frame becomes cells: the symbol (⌖ for position, all 14 ASME symbols),
   the zone (Ø, value, Ⓜ/Ⓛ, Ⓟ height), then one cell per datum.

**Why parse loosely:** Agilan can add fields to the result without breaking the
UI, and anything the UI can't draw is reported in words. A unit test rebuilds
every callout's text from its parts and checks it matches the engine's `text`,
so the drawn frame and the text can't drift apart.

## Step 10: Open a row, copy the result

![Frames](img/r4-frames.png)

**You see**, after clicking a row (or Enter on it), the engine's reasoning,
the rule and the features used. **Expand all** opens every row; **Copy** puts
every callout on the clipboard as text, one per line:

```
nist_ctc_01.stp (mm)
C04  4× Ø25 ±0.2 |⌖|Ø0.4Ⓜ|A|B|C|
```

**Why the reasoning is one click away:** a checker needs the callout first and
the why second; showing every rationale at once makes the table hard to scan.

---

## How it's tested

Every step above has tests. All of them run with no engine and no API key.

| Kind | What | Count |
|---|---|---|
| **Unit** (Vitest, no browser) | Manifest loading, file checks, shortcuts, schema → form, defaults and merge patch, error messages, Carter's schema (11 key, 74 advanced), result parsing, every callout's text, the table's HTML | 89 |
| **Browser** (Playwright, real Chromium) | Each step above, clicked and typed as a user would, failing on any console error | 49 |
| **Screenshots** | Every image on this page, regenerated from the real app | `npm run docs:screenshots` |

Commands and the full list are in [ui/TESTING.md](../../ui/TESTING.md).

```sh
cd ui
npm install
npx playwright install chromium   # once
npm run dev                       # the app, http://localhost:5173
npm run test:all                  # unit + browser tests
```

## What's next

| Task | Changes in this walkthrough |
|---|---|
| **R5** chat and tool loop | Step 8 becomes real: the chat model, `generate_gdt`, your overrides sent to the engine, a units confirmation |
| **A5** Agilan's API | Step 9 shows your part's callouts, not the sample |
| **C3** Carter's profiles | Step 3 starts from the chosen profile's values, and blank settings get values |
| **R6** 3D view | Hovering a row in step 9 highlights its faces; clicking a face picks a datum |
