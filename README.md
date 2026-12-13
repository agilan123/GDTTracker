# GDTTracker: session plan

**What we're building:** a chat-style app with selectable plugins. The first
plugin takes a CAD part (STEP) and a chosen GD&T standard, and returns the GD&T
callouts for that part as JSON, the same way every time. Users can change the
key settings of a standard (and every setting in advanced mode) without
touching code.

**This file is the task list for one 2-hour session.** Each person's Claude Code
instance should read all of it, then work only on the tasks for its owner.

```
 Carter                      Agilan                       Rahul
 standards/                  engine/                      ui/
 ┌───────────────┐  profile  ┌─────────────────┐  result  ┌──────────────────┐
 │ Standard      │ ────────▶ │ GD&T engine     │ ───────▶ │ Chat UI with     │
 │ profiles +    │   JSON    │ STEP + profile  │   JSON   │ plugins; the     │
 │ settings      │           │ → callouts      │          │ GD&T plugin      │
 │ schema        │ ◀──────── │ (deterministic) │ ◀─────── │ renders results  │
 └───────────────┘ fixtures  └─────────────────┘  upload  └──────────────────┘
          ▲                     contracts/  (shared by all three)        │
          └──────────── settings form is generated from the schema ──────┘
```

The three parts meet only at the **contracts** below. If all three of us build
against the contracts and the example files in `contracts/fixtures/`, nobody
waits on anybody.

---

## Timeline (2 hours)

| Time | Who | What |
|---|---|---|
| 0:00–0:20 | All | Read this file. Carter and Agilan agree the profile contract; Agilan and Rahul agree the result contract. Commit `contracts/` as **v0.1**. |
| 0:20–1:30 | Each | Work your own task list, against the fixtures, not each other's live code. |
| 1:30–1:50 | All | Integration: Rahul's UI uploads CTC 1 → Agilan's engine runs it with Carter's profile → the UI renders the callouts. |
| 1:50–2:00 | All | Demo, then each person adds their unfinished tasks and next steps to `NEXT.md`. |

---

## Repository layout

```
contracts/                 shared; changes need all three to agree (see Rules)
  profile.schema.json      what a standard profile may contain   (Carter owns)
  result.schema.json       what the engine returns               (Agilan owns)
  plugin.schema.json       what a plugin declares to the UI      (Rahul owns)
  fixtures/
    profile.asme-y14.5-2018.json
    result.ctc1.json       a hand-written example result, for the UI to use before the engine exists
    ctc1.expected.md       Carter's answer key for CTC 1
standards/                 Carter
engine/                    Agilan (Python)
ui/                        Rahul
samples/                   NIST STEP files, gitignored (engine/scripts/fetch_samples.sh)
part_log/                  last 100 parts measured: reports, metrics, cache; gitignored
                           (python -m gdt_engine.partlog, from engine/)
docs/
  features/                one feature report per task/PR, e.g. docs/features/A2.md
  features/_TEMPLATE.md    copy this to start a report
NEXT.md                    written at the end of the session
```

---

## Workflow: branches, pull requests, reviews

1. **One task, one branch, one PR.** Name the branch `feature/<task ID>`, using the
   IDs from the task list below: `feature/A2`, `feature/R4`, `feature/C1`. A task
   split across several PRs adds a suffix: `feature/A4-position`.
2. **Never commit straight to `main`.** All work arrives through a PR.
3. **Every PR carries a feature report** at `docs/features/<task ID>.md`, written
   from `docs/features/_TEMPLATE.md`. The report goes in the same PR as the code
   and also serves as the PR description. Whoever reviews reads it first.
4. **One approving review before merge.** A teammate other than the author
   reviews. This is a norm, not a GitHub block: if nobody is free and the
   change is needed to keep going, the author may merge, and writes "merged
   without review" in the report's status line so it gets a look afterwards.
5. **Keep PRs small** enough to review in about 10 minutes. Merge with
   squash, and keep the task ID at the start of the title: `A2: faces to
   features`.

---

## Contracts v0.1 (drafts: change them in the first 20 minutes, then freeze)

### 1. Standard profile (Carter → Agilan, and Carter → Rahul)

A profile is one JSON file holding every choice the engine makes. The engine
contains no tolerance numbers of its own.

Profiles are applied as layers. The engine merges them in this order, using
JSON Merge Patch (RFC 7386):

`base standard`, then `shop overrides`, then `user overrides from the UI`

A user's overrides are only the values they changed.

```json
{
  "schema": "gdt-profile/0.1",
  "id": "asme-y14.5-2018_iso2768-mK",
  "label": "ASME Y14.5-2018, general tolerances ISO 2768-mK",
  "standard": { "family": "ASME", "document": "Y14.5", "edition": "2018" },
  "units": "mm",
  "size_principle": "envelope",
  "datums": {
    "primary":   { "strategy": "largest_plane" },
    "secondary": { "strategy": ["hole_pair", "single_axis", "perpendicular_plane"] },
    "tertiary":  { "strategy": ["hole_pair", "perpendicular_plane"] },
    "user_selected": null
  },
  "rules": {
    "datum_a_flatness":      { "enabled": true },
    "datum_b_perpendicular": { "enabled": true, "material_condition": "MMC" },
    "pattern_position":      { "enabled": true, "material_condition": "MMC", "zone": "size_band_x1" },
    "opposite_face_parallel":{ "enabled": true },
    "side_perpendicularity": { "enabled": true },
    "general_profile_note":  { "enabled": true, "zone": "linear_band_at_envelope" }
  },
  "tables": {
    "linear":           [[3, 0.1], [6, 0.1], [30, 0.2], [120, 0.3], [400, 0.5], [1000, 0.8], [2000, 1.2], [4000, 2.0]],
    "flatness":         [[10, 0.05], [30, 0.1], [100, 0.2], [300, 0.4], [1000, 0.6], [3000, 0.8]],
    "perpendicularity": [[100, 0.4], [300, 0.6], [1000, 0.8], [3000, 1.0]]
  },
  "thresholds": { "minor_feature_area_fraction": 0.01, "minor_slot_area_fraction": 0.002 }
}
```

- **Table format:** each entry is `[upper bound of nominal size, tolerance]`.
- **Datum override:** `datums.user_selected` lets the UI force datums, e.g.
  `{"A": "F003", "B": "F010"}`.
- **`size_principle`:** `envelope` follows ASME Rule #1; `independency` follows ISO 8015.
- **Settings levels:** in `profile.schema.json`, every setting carries
  `"x-level": "key"` or `"x-level": "advanced"`. The UI builds its settings form
  from the schema: key settings by default, everything in advanced mode.

### 2. Engine result (Agilan → Rahul)

```json
{
  "schema": "gdt-result/0.1",
  "part": { "name": "nist_ctc_01.stp", "units": "mm", "faces": 120,
            "bbox": { "min": [0, 0, 0], "max": [800, 400, 50] } },
  "profile": { "id": "asme-y14.5-2018_iso2768-mK", "sha256": "…", "overrides": {} },
  "features": [
    { "id": "F001", "kind": "plane", "faces": [1, 7], "area": 312000.0,
      "normal": [0, 0, 1], "centroid": [400, 200, 50] },
    { "id": "F005", "kind": "hole", "faces": [22], "diameter": 25.0,
      "axis": { "point": [100, 50, 0], "dir": [0, 0, 1] } }
  ],
  "datums": [ { "label": "A", "feature": "F001" } ],
  "callouts": [
    {
      "id": "C04",
      "rule": "pattern_position",
      "features": ["F005", "F006", "F007", "F008"],
      "count": 4,
      "size": { "nominal": 25.0, "plus": 0.2, "minus": 0.2, "symbol": "diameter" },
      "frames": [
        { "characteristic": "position",
          "zone": { "shape": "diameter", "value": 0.4 },
          "modifier": "MMC",
          "datums": ["A", "B", "C"] }
      ],
      "text": "4× Ø25 ±0.2 |⌖|Ø0.4Ⓜ|A|B|C|",
      "rationale": "Pattern of 4 holes perpendicular to A; position at MMC per profile.rules.pattern_position."
    }
  ],
  "notes": ["UNLESS OTHERWISE SPECIFIED: ⌓ 1.6 ALL OVER |A|B|C|"],
  "warnings": [],
  "mesh": null
}
```

- **Feature and face IDs** must come out the same on every run of the same
  file. The UI uses them to highlight features and to let a user pick datums.
- **`mesh`** is optional in v0.1 (positions, indices, and the triangle range for
  each face). It lets the UI draw the part and highlight faces.

### 3. Plugin manifest (Rahul)

```json
{
  "schema": "plugin/0.1",
  "id": "gdt",
  "name": "GD&T",
  "accepts": [".step", ".stp"],
  "settings_schema": "contracts/profile.schema.json",
  "profiles_endpoint": "GET http://127.0.0.1:8001/v1/profiles",
  "run": "POST http://127.0.0.1:8001/v1/analyze  (multipart: file, profile_id, overrides JSON)",
  "renderers": ["callout-table", "part-viewer-3d"],
  "tool": {
    "name": "generate_gdt",
    "description": "Generate GD&T callouts for an uploaded STEP part under a chosen standard profile.",
    "input_schema": { "type": "object",
      "properties": { "file_id": {"type": "string"}, "profile_id": {"type": "string"},
                      "overrides": {"type": "object"} },
      "required": ["file_id", "profile_id"] }
  }
}
```

**The "GPT-like" part:** the chat model gets each enabled plugin's `tool` as a
tool definition (for example via the Claude API's tool use, model
`claude-opus-5-5`). The model may choose a profile, explain callouts and answer
questions about them. **It never writes tolerance values itself.** Every
number on screen comes from the engine. This is what keeps the output
deterministic and defensible.

---

## Tasks

Task IDs are stable so we can refer to them in chat. ★ marks the tasks that
make the 1:30 integration work; do those first.

### Agilan: engine (`engine/`)

Goal: `STEP file + profile → result JSON`, deterministic, tested, served over HTTP.

- [ ] **A1 ★ Setup.** Python 3.11+ venv, `pip install cadquery-ocp==8.0.1.1.0`
      (gives OpenCASCADE as `OCP`). Write `engine/scripts/fetch_samples.sh` to
      download the NIST PMI test models
      (https://www.nist.gov/system/files/documents/noindex/2024/06/19/NIST-PMI-STEP-Files.zip,
      ~14 MB) into `samples/`, and add `samples/` and `.venv/` to `.gitignore`.
      *Done when* the CTC 1 STEP file loads and prints its face count.
- [ ] **A2 ★ Faces → features** (`engine/gdt_engine/geometry.py`). Classify each
      face as plane, cylinder or other. Merge coplanar planes into one feature,
      and coaxial cylinders of equal radius into one feature; 360° of cylinder
      makes a hole or a boss. Give features IDs F001… in a fixed sort order.
- [ ] **A3 ★ Profile loading** (`engine/gdt_engine/profile.py`). Load a profile,
      apply the shop and user overrides with JSON Merge Patch, check it against
      `contracts/profile.schema.json`, and hash the result. There must be no
      hard-coded tolerance numbers anywhere else.
- [ ] **A4 ★ Rules** (`engine/gdt_engine/rules.py`). Implement the rules in
      `profile.rules`, using `profile.datums` to choose datums, and write output
      that matches `contracts/result.schema.json`. Do pattern position first:
      it is the callout everyone recognizes.
- [ ] **A5 ★ HTTP API** (`engine/gdt_engine/server.py`, FastAPI on port 8001).
      `GET /v1/profiles` lists the files in `standards/profiles/`; `POST
      /v1/analyze` runs the engine. Return 422 with a message for files the
      engine can't read.
- [ ] **A6 Tests.** Same input twice gives byte-identical JSON. Every output
      validates against the schema. CTC 1 matches Carter's answer key for datums
      and hole positions.
- [ ] **A7 (stretch)** Slots (two parallel walls facing each other across
      empty space); the `mesh` field; the `datums.user_selected` override.

### Rahul: UI and plugin host (`ui/`)

Goal: a chat interface where a user enables the GD&T plugin, uploads a part,
picks a standard and settings, and sees the callouts.

- [ ] **R1 ★ App shell.** A chat layout: conversation in the centre, a plugin
      picker, file upload. Stack is your call; pick what you can ship in an
      hour.
- [ ] **R2 ★ Plugin registry.** Load plugin manifests (`contracts/plugin.schema.json`)
      from `ui/plugins/*.json`. Each enabled plugin adds its tool, its settings
      panel and its renderers. Nothing GD&T-specific may live in the host.
- [ ] **R3 ★ Settings from the schema.** Build the settings form from
      `profile.schema.json`: show `x-level: key` settings by default, everything
      in advanced mode. Send only the changed values as `overrides`.
- [ ] **R4 ★ Callout renderer.** A table built from `result.callouts`: count,
      size, a feature control frame drawn as boxed cells, datums, and the
      rationale on expand. Develop it against
      `contracts/fixtures/result.ctc1.json` until 1:30.
- [ ] **R5 Chat tool loop.** Wire `generate_gdt` as a tool for the chat model.
      The model calls it, and the UI renders the result card in the
      conversation. Keep the API key in a server-side environment variable,
      never in the browser.
- [ ] **R6 (stretch)** 3D part view from `result.mesh` that highlights a
      callout's faces when you hover it; click a face to set it as datum
      A, B or C (this fills `datums.user_selected`).

### Carter: standards and profiles (`standards/`, `contracts/profile.schema.json`)

Goal: one interface for many standards. Write down what an expert would
choose, in a form the engine runs and the UI can show.

- [ ] **C1 ★ Rule catalogue** (`standards/RULES.md`). In plain language: for each
      feature type (datum planes, hole patterns, bosses, slots, opposite faces,
      side faces, everything else), what control a checker expects under ASME
      Y14.5-2018, and which datums and modifiers it uses. Mark each setting
      **key** (normal users change it) or **advanced**. Your Claude instance
      turns this into the schema; you check that it's right.
- [ ] **C2 ★ Profile schema** (`contracts/profile.schema.json`). Starting from the
      draft above: what's missing, what's wrong, and what a user would expect to
      change. Give every setting a label, units, a range and an `x-level`.
- [ ] **C3 ★ First profile** (`standards/profiles/asme-y14.5-2018_iso2768-mK.json`).
      Check the values in the draft. They come from the prototype and are shop
      defaults, not functional tolerances.
- [ ] **C4 ★ Answer key for CTC 1** (`contracts/fixtures/ctc1.expected.md`).
      Using NIST's CTC 1 drawing, list the datums and the callouts a correct
      output should contain, and which differences between our output and
      NIST's are acceptable. This is Agilan's test.
- [ ] **C5 Second standard.** An ISO GPS profile (ISO 1101 with ISO 8015
      independency, general tolerances per ISO 22081 or ISO 2768). List every
      place where it can't be expressed with the current schema. Those gaps are
      the most valuable output of this task.
- [ ] **C6 (stretch)** The datum selection policy. The prototype's "largest
      plane = A" disagreed with NIST's designers on most test parts (they chose
      mounting faces). Write down how an engineer actually picks A, B and C, and
      which of those signals the geometry alone can provide.

---

## Lessons from the earlier prototype (deleted, read before starting A2–A4)

- **Data:** the NIST PMI test models (CTC 1–5, FTC 6–11, STC 6–10) come in pairs:
  AP203 has geometry only; AP242 also holds the designer's semantic GD&T, which
  makes a free answer key. Skip the `-tg` files: they are mesh-only, with no
  exact geometry.
- **OCP pitfalls:**
  - `Bnd_Box.Get()` doesn't bind; use `CornerMin()` / `CornerMax()`.
  - The bounding box of the whole shape was inflated (about ±590 mm). Use the
    union of `BRepBndLib.AddOptimal_s` boxes for each face.
  - A plane's normal must be flipped when the face is `REVERSED`.
  - Hole versus boss comes from the face normal compared with the axis.
- **Reading NIST's GD&T:** `STEPCAFControl_Reader.SetGDTMode(True)` with
  `XCAFDoc_DimTolTool`. OpenCASCADE does not link datums that are features of
  size (holes) to their faces. The prototype parsed the STEP text to recover
  them.
- **Units and shapes:** some files are in inches, so detect `INCH` in the
  `LENGTH_UNIT`. FTC 9 has several free shapes; combine them into one compound.
- **What worked:**
  - Two holes of the same size perpendicular to A, chosen in the direction of
    the part's longest side, gave NIST's B and C on CTC 1.
  - Grouping features by kind, size and direction gives the `4×` pattern
    callouts.
  - Feature control frames for minor features were noise; a single general
    profile note handles everything left over.
- **Ignore small features:** engraved lettering is detected as dozens of tiny
  slots. Drop slots below `minor_slot_area_fraction` of datum A's area.

---

## Rules for Claude Code agents working in this repo

1. **Find your owner's tasks above** (A, R or C). Work them in order, ★ first.
   Don't change another owner's directory.
2. **`contracts/` is shared.** After 0:20, don't change a contract on your own.
   Write the proposed change in `contracts/CHANGES.md` and tell your human, who
   tells the others. Adding an optional field is fine; renaming or removing one
   is not.
3. **Build against the fixtures.** Don't wait for another component. If a
   fixture is missing what you need, add it to the fixture and note it in
   `contracts/CHANGES.md`.
4. **Determinism (engine):** no randomness, no reliance on dict or set order, and
   fixed sort keys for every tie. Round floats to a fixed precision before
   output.
5. **No made-up numbers:** every tolerance value comes from a profile. The chat
   model explains results; it never produces them.
6. **Before you report a task done,** run its "done when" check, or say plainly
   that you couldn't.
7. **Commit small** and prefix messages with the task ID, e.g.
   `A2: merge coaxial cylinders`. Work on `feature/<task ID>`, never on `main`.
   Before the first push of a PR, write its feature report (see
   [CLAUDE.md](CLAUDE.md) and the Workflow section).
8. **At 1:50**, add your unfinished tasks and blockers to `NEXT.md`.
