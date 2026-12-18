# Answer key: NIST CTC 1

**Owner:** Carter (task C4). **Used by:** Agilan's engine test (A6).

This file says what a correct engine result for NIST's test part CTC 1 must
contain, and which differences from NIST's own GD&T are acceptable. It is
written against the mm profile, `standards/profiles/asme-y14.5-2018_iso2768-m_mm.json`.

**What the test checks:** that the drawing is complete and valid. Every face
is accounted for, every feature of size has a size tolerance, and the datum
frame is valid. It also checks which features get a callout, what kind of
control it is, and which datums it references. It doesn't require the same
callouts as NIST. **It doesn't check tolerance values.**
Those come from the profile and the user, not from NIST, so NIST's flatness
0.2 and our 0.05 are both correct.

## The part

| | |
|---|---|
| File | `samples/nist/NIST-PMI-STEP-Files/nist_ctc_01_asme1_ap242-e1.stp` (fetched by `engine/scripts/fetch_samples.sh`) |
| Units | Millimetres (the file declares mm, and the size check agrees) |
| Size | 800 × 450 × 150, from (-400, -225, -100) to (400, 225, 50) |
| Faces | 117: 56 planes, 57 cylinders, 4 cones |

It is a rectangular plate whose top face lies at z = 0. It has:

- four Ø35 holes near the corners;
- four Ø25 holes in a rectangle;
- several Ø20 cross holes;
- two slots;
- a hexagonal boss;
- R50 rounded corners.

**How features are named here.** Feature ids (`F001`…) don't exist until A2,
so features are named by the face numbers `gdt_engine.load.faces()` gives them,
plus their geometry. Coordinates are in mm, in the file's own frame. Face
numbers were read with the A1 loader and OpenCASCADE 7.8 (`cadquery-ocp
8.0.1.1.0`).

| Name used below | Faces | Geometry |
|---|---|---|
| **Top face** | 98 | Plane, normal +Z, at z = 0, area 222,955 mm². The largest plane on the part |
| **Front-left Ø35** | 90, 91 | Hole Ø35, axis Z, at (-325, -175), through 100 deep |
| **Front-right Ø35** | 76, 77 | Hole Ø35, axis Z, at (325, -175) |
| Back-left Ø35 | 74, 75 | Hole Ø35, axis Z, at (-325, 175) |
| Back-right Ø35 | 72, 73 | Hole Ø35, axis Z, at (325, 175) |
| 4× Ø25 | 1–2, 92–93, 94–95, 96–97 | Holes Ø25, axis Z, at (±160, ±45), 50 deep |
| Right end face | 25 | Plane, normal +X, at x = 400 |
| Slot, 85 wide | 42, 38 | Walls at x = -192.5 and x = -107.5, facing each other |
| Slot, 50 wide | 89, 85 | Walls at y = 25 and y = -25, between x = 235 and x = 335 |
| Front-right corner | 23, 24 | Plane at y = -225 (normal -Y) and the R50 round centred at (350, -175) |
| Hexagonal boss | 106–111 | Six planes, 100 across flats (sides 57.74 long), centred on (0, 0) |

## NIST's GD&T (for reference)

From the semantic GD&T in the AP242 file. NIST's B and C are holes, and
OpenCASCADE doesn't link hole datums to their faces, so B and C were traced
through the file's `ITEM_IDENTIFIED_REPRESENTATION_USAGE` records.

| Feature | NIST's callout |
|---|---|
| Datum A: top face | Flatness 0.2 |
| Datum B: front-left Ø35 | Size Ø35 +0 / -0.2 |
| Datum C: front-right Ø35 | Size Ø35 +0.2 / -0 |
| Right end face | Perpendicularity 1.5 to A |
| Slot, 85 wide | Position 0.75 to A, B, C |
| Slot, 50 wide | Position 0.75 to A, B, C |
| Front-right corner | Profile of a surface 1.25 to A, B, C |
| Hexagonal boss, all around | Profile of a surface 0.5 to A |
| Back Ø35 holes | Size 34.8–35.2 |
| One Ø25 hole | Size ±0.15 |
| Two Ø20 cross holes (axis Y, at x = ±30) | Size +0.05/-0.1 and +0.1/-0.05 |
| A 60° angle | ±0.5° |

NIST puts no material condition modifiers and no position tolerances on the
holes.

## Run 1: the mm profile with its defaults

Settings: the mm profile, no overrides. That means part mode (no assembly),
CMM on, and datum setup automatic with `datums.selection.prefer = planes`.

**Required:**

| # | Check |
|---|---|
| 1.1 | `part.units` is `mm` |
| 1.2 | Datum **A** is the top face (face 98), as NIST chose. It is the largest, most important mating face. Features stand above it, so it isn't an outer face, but the only outer face facing up is small (`RULES.md` section 3.3) |
| 1.3 | Datums **B** and **C** are outer planes, at right angles to A and to each other: one is an end face (x = ±400, face 5 or 25), the other a side face (y = ±225, faces 7 + 23 or 27 + 47), in either role |
| 1.4 | A warning says the datums were chosen without an assembly |
| 1.5 | A flatness callout on A, with no datum references |
| 1.6 | A perpendicularity callout on B to A, and on C to A and B |
| 1.7 | Every hole that is a full 360° and not a datum gets a size and a position to A, B, C at MMC: holes are treated as clearance holes, because none are marked as tapped |
| 1.8 | Holes of the same size and direction are grouped: the four Ø35 holes in one callout (`4×`), and the four Ø25 holes in another |
| 1.9 | A warning says no holes were marked as tapped, so all are treated as clearance holes |
| 1.10 | A general profile note: profile of a surface, all over, to A, B, C, covering every face without its own callout |
| 1.11 | No concentricity or symmetry anywhere |
| 1.12 | Running twice gives byte-identical JSON |
| 1.13 | **Every face is accounted for.** Each of the 117 faces is listed in at least one callout's features, or in the features the general profile note covers. The result must list both (see `contracts/CHANGES.md`) |
| 1.14 | **Every feature of size has a size tolerance:** ± (its own or from ISO 2768-m), a fit class, or basic dimensions plus a profile callout. This covers every full hole, and the hex boss |
| 1.15 | The hex boss: its side length as a basic dimension with a count (`6X 57.74`), plus a profile of a surface callout marked `TYP` |
| 1.16 | The datum frame is valid: A, B and C stop all six ways the part can move |

## Run 2: NIST's datums

Settings: the mm profile with one override: `{ "datums": { "selection": { "prefer": "holes" } } }`.

**Required:** everything in run 1 except 1.3, 1.6 and 1.8 (1.13 to 1.16 still apply), plus:

| # | Check |
|---|---|
| 2.1 | Datum **B** is the front-left Ø35 hole (faces 90, 91) |
| 2.2 | Datum **C** is the front-right Ø35 hole (faces 76, 77) |
| 2.3 | B gets its size and perpendicularity of its axis to A, RFS |
| 2.4 | C gets its size and position to A and B, RFS |
| 2.5 | The two back Ø35 holes are grouped (`2×`) with position to A, B, C at MMC |
| 2.6 | The four Ø25 holes are grouped (`4×`) with position to A, B, C at MMC |

The back pair would make an equally valid B and C, and so would swapping B and
C. Carter chose NIST's pair and order as the expected answer. If 2.1 or 2.2
fails that way, the engine's tie-break rule differs from NIST's choice; the
drawing isn't wrong.

## Required once slots are supported (A7)

| # | Check | Run |
|---|---|---|
| S.1 | Slot 85 wide: width and position of its centre plane to A, B, C, at MMC | both |
| S.2 | Slot 50 wide: the same | both |

Until A7, the slots are covered by the general profile note, and these checks
are skipped.

## Acceptable differences from NIST

| Difference | Why it's acceptable |
|---|---|
| Different tolerance values everywhere | Values come from the profile or the user |
| Sizes use ISO 2768-m (e.g. Ø35 ±0.3) instead of NIST's individual ± | The profile's general size tolerances |
| B and C as planes in run 1 | `prefer = planes` is the profile default; run 2 checks NIST's choice |
| Callouts NIST doesn't have: position on holes, perpendicularity or position on B and C, slot modifier MMC | Our rules control every feature of size, which a complete drawing should |
| Fewer feature control frames than NIST: no individual callouts on the right end face or the front-right corner | The general profile note covers them. 1.13 checks that every face is covered somehow |
| The hex boss profile references A, B, C instead of A only | Our polygon rule references all three |

## Not tested

- Tolerance values and size limits.
- The 60° angle.
- How the result is presented. Callout text, order and ids aren't checked, only
  their content.
- The partial cylinders: R50 corner rounds and the slot ends. They aren't holes,
  and shouldn't get hole callouts.

If a test fails on something listed here, it's the test that is wrong, not the engine.
