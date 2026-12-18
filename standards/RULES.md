# GD&T rule catalogue (ASME Y14.5-2018)

**Status:** ready for review. Written by Claude from Carter's direction, with Carter's decisions recorded.
**Task:** C1, with the datum policy from C6 folded in.

This file says, in plain language, how the engine decides what GD&T a part
gets. `contracts/profile.schema.json` is generated from it. Every choice or
number the engine needs is a **setting** in the profile, marked **[key]** (a
normal user may change it) or **[advanced]**. The engine contains no tolerance
values of its own.

## Glossary for non-GD&T readers

| Term | Meaning |
|---|---|
| **Datum** | A reference that measurements start from, labelled A, B, C. On the real part it is a physical feature (a face or a hole) that is held against a fixture or probed on a CMM. |
| **Datum reference frame** | The coordinate system built from A, B and C. **A** (primary) is the face the part sits on: it stops movement up/down and tipping (3 degrees of freedom). **B** (secondary) stops sliding one way and rotating (2 more). **C** (tertiary) stops the last slide (1 more). |
| **Feature of size** | A feature with a size you measure across: a hole, a shaft, a slot, a tab. A flat face is not one. |
| **Feature control frame (FCF)** | The boxed callout, e.g. `|⌖|Ø0.25Ⓜ|A|B|C|`: characteristic, tolerance zone, modifier, datums. |
| **MMC** | Maximum material condition: the smallest hole or largest shaft. A position tolerance "at MMC" (Ⓜ) grows by however much the hole is larger than its smallest size: the "bonus" tolerance. |
| **RFS** | Regardless of feature size: no modifier, the tolerance stays fixed. |
| **CMM** | Coordinate measuring machine: probes the part in 3D, so it can measure faces a surface plate cannot reach. |
| **Surface plate / inspection table** | A flat granite table. The part sits on its datum faces and is measured with height gauges and indicators. Needs faces that sit flat. |
| **Mating feature** | A feature that touches or fits into a feature of another part in the assembly. |

---

## 1. Two modes

| Input | Mode | What drives datums and callouts |
|---|---|---|
| STEP part only | **Part mode** | Best practice on the part's own geometry: exposed, inspectable features become datums (section 3). |
| STEP part **+ STEP assembly** | **Assembly mode** | How the part is used: what it mounts on, what locates it, what fits into it (section 4). Part-mode rules fill any gaps. |

Both modes end with the same callout rules (section 6) and the same general
profile note for everything left over.

**Manual correction:** the assembly file can't always be read cleanly (missing
parts, fasteners modelled as simple cylinders, odd naming). The user can tell
the chat agent what it got wrong, for example "face F003 bolts to the frame" or
"F012 and F013 are dowel holes", and the agent turns that into overrides
(`assembly.manual_mates`, `datums.user_selected`). Manual input always wins
over detection.

---

## 2. Settings that apply to both modes

| Setting | Meaning | Level | Default |
|---|---|---|---|
| `inspection.cmm` | A checkbox in the UI: **"Coordinate measuring machine (CMM)"**. Checked: the part is inspected on a CMM. Unchecked: on an inspection table (surface plate), which decides whether faces with bosses can be datums (section 3.1) and favours three faces at right angles. | key | `true` (checked) |
| `dimensions.explicit_tolerances` | Every dimension carries its own tolerance on the callout (e.g. `1.250 ±.005`), instead of relying on the title block. | key | `true` |
| `dimensions.decimal_places` | Decimal places for dimensions written with their own tolerance. | key | `3` (`.XXX`, `±.005`) |
| `units` | `inch` or `mm`: the units callouts are written in. If the STEP file is in other units, the engine converts. | key | `inch` (first customers are in the US) |
| `datums.user_selected` | Force datums, e.g. `{"A": "F003", "B": "F010", "C": "F011"}`. | key | none |

---

## 3. Part mode: datums from the part alone

### 3.1 Datum candidates

**Planes.** Any planar feature on the outside of the part is a candidate. The
engine merges coplanar faces, so **a surface split by grooves, pockets, holes
or slots is still one candidate**. Nothing is rejected automatically except
under one condition:

| Condition | Rule | Setting |
|---|---|---|
| Part is inspected on a **surface plate** (CMM box unchecked) | Reject a plane if a boss or other protrusion stands proud of it within its outline, because the part can't sit flat on it. | applies when `inspection.cmm = false` |
| Part is inspected on a **CMM** (default) | Keep it. A CMM probes the face around the boss. | |

Candidates are then **ranked** by how good a datum they make:

1. **Exposure:** how much of the face a fixture or probe can reach from outside the part.
2. **Size and spread:** area, and how far the face extends in both directions (a long thin strip is a poor datum).
3. **Orthogonal partners:** whether planes at right angles to it exist, so it can build a full frame with them.

Ranking weights: `datums.candidates.ranking` [advanced].

**Cylinders.** A full 360° hole or boss is a candidate if it is long enough to
hold an axis steady: `datums.candidates.cylinder.min_length_ratio`
[advanced], length ÷ diameter, default `0.3`.

**Not candidates in v0.1:** freeform, conical and spherical surfaces, threads.
Datum targets (points or small areas, used on castings) are a known gap.

### 3.2 Choosing A, B, C in part mode

- **A:** the highest-ranked plane.
- **B and C:**
  - On a surface plate (`inspection.cmm = false`): the two highest-ranked planes at right angles to A and
    to each other. This gives the classic "sit, push, stop" fixture.
  - On a CMM (default): the same three-plane frame by default. Use holes instead if the
    part has a clear locating pair (two equal holes perpendicular to A along the
    part's long side, which matched NIST's choice on CTC 1).
    Setting: `datums.part_mode.prefer` [advanced], `planes` or `holes`, default `planes`.

The result carries a warning that the datums were chosen without assembly
context.

---

## 4. Assembly mode: datums and callouts from function

### 4.1 Find the part in the assembly

1. **Locate every instance** of the uploaded part in the assembly. A part used
   four times appears four times, each with its own position. Match by product
   name first, then confirm by geometry (same face count and bounding box), since
   names often differ between files. If no match is found, warn and fall back to
   part mode.
2. **Find the neighbours** of each instance: every other part whose geometry
   touches or comes within `assembly.contact_tolerance` [advanced], default
   `0.05 mm`.
3. **A feature that mates in any instance counts as mating.** If instances
   disagree (one bolts down on face F003, another on F007), report both and warn.

### 4.2 Assembly features to detect

| Kind | How the engine recognises it | Role it implies |
|---|---|---|
| **Mating surface** | A face of a neighbour is coplanar with ours, normals opposite, outlines overlapping. | Mounting face, stop or shoulder. |
| **Hole/shaft fit** | A cylinder of a neighbour is coaxial with ours. Diameter difference ≈ 0: press or location fit. Small gap: sliding or locating fit. | Locating feature, or functional fit (bearing, pin, spigot). |
| **Fastener through a clearance hole** | A screw or bolt passes through our hole with a gap. | Clearance hole (section 6.1). |
| **Fastener in a tapped hole** | Our hole is threaded, or the screw's diameter matches our hole's thread size. | Tapped hole (section 6.1). |
| **Locking features** | Keys and keyways; retaining-ring grooves; dowels; snap and locking tabs. | Positive location or anti-rotation: high importance. |
| **No contact** | None of the above. | Non-mating: general note only. |

Locking features are hard to detect reliably. v0.1 may only flag likely
candidates and ask the user to confirm them. **Gear and spline teeth are out of
scope for v0.1.** v0.1 is tested on simple prismatic parts such as NIST CTC 1.

### 4.3 Importance order

Callouts are assigned in this order, so the most important features get the
most explicit control relative to the right datums:

1. Primary mounting surface (largest contact with the part ours attaches to)
2. Locating features (dowels, pilots, spigots, locating faces)
3. Clocking or anti-rotation features (second dowel, key, flat)
4. Functional fits (bearing bores, shafts, pins)
5. Fastener holes (tapped and clearance)
6. Other contact surfaces (stops, shoulders)
7. Non-mating features

`assembly.parent` [key]: the part ours mounts to, if the engine can't tell
(default: the neighbour with the largest contact area).

### 4.4 Choosing A, B, C in assembly mode

Datums follow how the part is located when assembled, **whatever kind of
feature that is**:

- **A:** the primary mounting surface (importance 1).
- **B, C:** the features that locate and clock the part (importance 2 and 3),
  in the order they constrain it. They may be planes (the part pushes against
  a shoulder and a stop), holes (dowels), or one of each.
- A turned part located on two bearing journals uses their common axis **A-B**
  instead. Setting: `datums.allow_common_axis` [advanced], default `true`.
- If `inspection.cmm = false` and the functional datums can't be
  fixtured on a table, warn. Don't silently swap datums: the functional
  choice stands, and the user decides.

### 4.5 Controls on the datum features themselves

| Datum feature | Callout | Setting |
|---|---|---|
| **A, plane** | Flatness, no datum reference. | `rules.datum_a_flatness` [key on/off] |
| **B, plane** | Perpendicularity to A. | `rules.datum_b_control` |
| **B, hole or boss** | Size + perpendicularity of its axis to A. | `rules.datum_b_control.material_condition` [key] |
| **C, plane** | Perpendicularity to A and B (or profile). | `rules.datum_c_control` |
| **C, hole** | Size + position to A and B. | `rules.datum_c_control.material_condition` [key] |

---

## 5. Where tolerance values come from

The engine never invents a number. Every value is in the profile:

- **Hole and fastener tolerances:** `rules.tapped_hole_position.value` and
  `rules.clearance_hole_position.value` [key]. These are shop standards, not
  derived by formula. v0.1 defaults, in inches: tapped hole `Ø0.010` RFS,
  clearance hole `Ø0.010` at MMC. Expected to change once we have shop data.
- **Hole position zones are diametral** (a cylinder of diameter `t` around the
  true position), written `Ø t`. The alternative, a rectangular zone with
  separate ± limits in two directions, is not used by default.
  Setting: `rules.hole_position.zone_shape` [advanced], `diameter` (default)
  or `rectangular`.
- **Fit sizes** (shaft in hole): ISO 286 fit classes from the profile, e.g.
  `rules.fits.locating` [key].
- **Linear dimensions:** a US title block (below), not ISO 2768 (metric).
- **Form and orientation** (flatness, perpendicularity, parallelism) and the
  general profile note: one default value each in the profile, in inches. The
  values are set in task C3.

### 5.0 US title-block tolerances

Most US shops still print a default tolerance block on the drawing, where the
tolerance of a dimension follows the number of decimal places it is written
with:

| Written as | Tolerance (v0.1 default) |
|---|---|
| `.X` | ±.020 |
| `.XX` | ±.010 |
| `.XXX` | ±.005 |
| Angles | ±0.5° |

Setting: `tables.title_block` [advanced]. These are common values from
industry practice, accepted as v0.1 defaults.

In practice each dimension still carries its own tolerance, so the engine
writes **every dimension with an explicit tolerance** by default
(`dimensions.explicit_tolerances = true`). The title block is still printed as
a general note, as a fallback for anything without its own tolerance.

### 5.1 What a machine shop can hold (inches)

Typical shop capability, used to warn when a tolerance from the profile or the
user is hard to make:

| Tolerance | Difficulty |
|---|---|
| ±0.005" (position zone Ø0.010") and looser | Easily achievable in a normal machine shop |
| ±0.005" down to ±0.001" | Progressively harder, costlier |
| ±0.001" (zone Ø0.002") | Tight |
| ±0.0001" | Borderline unachievable: needs temperature control and stress relief in fixturing |

Setting: `warnings.tight_tolerance` [advanced], default `0.001` inch. Any
tolerance at or below it produces a warning in the result. The engine never
loosens a value on its own.

---

## 6. Callouts by feature role

Every feature of size gets its **size** (nominal ± tolerance) **plus** a
geometric control locating or orienting it to the datums. A size alone never
says where a feature is. Under Rule #1 (envelope), size limits also control
form, so form callouts are added only when function needs more.

### 6.1 Fastener holes

| Hole | Callout | Modifier | Why |
|---|---|---|---|
| **Tapped hole** (screw threads into it) | Thread size + `|⌖|Ø t Ⓟ h|A|B|C|` | none (RFS), projected zone Ⓟ | The thread locates the screw. A standard position tolerance from the shop table, no bonus. Ⓟ (below). |
| **Clearance hole** (screw passes through) | `Ø size ± tol` + `|⌖|Ø t Ⓜ|A|B|C|` | MMC | When the hole is made larger than its minimum, the screw has more room. MMC passes that on as extra position tolerance. |

**Projected tolerance zone (Ⓟ) on tapped holes, on by default.** A screw
follows the tapped hole's axis out of the part. If that axis tilts, the screw
leans and can hit the side of the clearance hole in the part bolted on top,
even when the tapped hole is "in position" at its own surface. Ⓟ moves the
tolerance zone up out of the part, over the height `h` where the screw passes
through the mating part, so the tilt is controlled where it matters.

- In assembly mode, `h` = thickness of the mating part at that hole.
- In part mode there is no mating part: use `rules.tapped_hole_position.projected_height`
  if the profile sets one. Otherwise leave Ⓟ off and warn.
- Setting: `rules.tapped_hole_position.projected` [key], default `true`.

Patterns of identical holes with the same role are called out once: `4× Ø9 ±0.1 |⌖|Ø0.25Ⓜ|A|B|C|`.
Tolerances are **not** split between mating parts by formula. Each hole type
gets its own shop value (section 5).

### 6.2 Other features

| Feature role | Callout | Modifier |
|---|---|---|
| **Shaft, pin or boss fitting into another part** | `Ø size` + `|⌖|Ø t Ⓜ|A|B|` (add C if clocking matters) | MMC for clearance fits, RFS for press and location fits |
| **Bearing or press-fit bore** | `Ø size` (fit class) + `|⌖|Ø t|A|B|` | RFS |
| **Rotating shaft journals** | `Ø size` + total runout `|⌰| t |A-B|` | none |
| **Keyway, key slot** | Width + `|⌖| t Ⓜ|A|B|` on the slot's centre plane | MMC |
| **Slot or tab** | Width + `|⌖| t Ⓜ|A|B|C|` on its centre plane | MMC |
| **Mating plane, not a datum** (stop, shoulder) | Profile of a surface `|⌓| t |A|B|C|` | none |
| **Face opposite A** (thickness) | Size only, plus `|∥| t |A|` if it mates | none |
| **Non-mating features** | Nothing individual. Covered by the general note: `UNLESS OTHERWISE SPECIFIED: ⌓ t ALL OVER |A|B|C|`. | |

**2018 edition:** concentricity and symmetry were removed. The engine must
never output them. It uses position or runout instead.

---

## 7. Decisions log

Choices Carter made while this catalogue was written, so they aren't reopened
by accident:

| Topic | Decision |
|---|---|
| Inputs | A STEP part, plus an optional STEP assembly. Without the assembly, part mode. Parsing problems are fixed by the user in chat. |
| Datum candidates | Never rejected automatically for holes, grooves or splits. Rejected for bosses only when the CMM box is unchecked. |
| Datum B and C | No built-in preference for holes or planes: assembly context decides. Orthogonal planes are easiest on an inspection table. |
| Fastener holes | Tapped: position RFS. Clearance: size + position at MMC. No equal split between parts. |
| Projected zones | On by default for tapped holes. |
| Inspection | CMM assumed; a checkbox in the UI, checked by default. |
| Units | Inch by default (first customers are in the US). |
| Hole position values | Ø0.010 for both tapped and clearance holes in v0.1; will change later. Diametral zones by default. |
| Linear tolerances | US title block (`.X ±.020`, `.XX ±.010`, `.XXX ±.005`, angles ±0.5°), with every dimension carrying its own tolerance. Default 3 decimal places (Carter would usually use 2; 3 is fine for now). |
| Gear teeth | Out of scope for v0.1. Test on simple parts such as NIST CTC 1. |
