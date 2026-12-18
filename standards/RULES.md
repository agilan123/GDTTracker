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

### 1.1 Units come first

Before anything else, the run's unit system is settled, and **every later
choice follows from it**: which profile applies, which tolerance tables and fit
standard, the default values, the shop-capability warnings and how numbers are
written.

1. **Detect.** The engine reads the length unit the STEP file declares, then
   checks it against the part's size (CTC 1 is 800 × 450 × 150: plausible in
   mm, but 20 m long if read as inches). It reports the unit, where it came
   from (`file` or `size_check`) and whether the two disagree.
2. **Confirm, every run.** The UI always shows the result, e.g. "Units: inches
   (from file). Change?", and the user confirms or changes it with one click.
   A disagreement between the file label and the size check is shown as a
   warning. The user's answer is final.
3. **Select.** Only profiles written for the confirmed units are offered.

Each profile is written for **one** unit system: it declares `units`, and every
value in it is in those units. Tolerance values are **never converted** between
systems (0.010" would become 0.254 mm, which no metric shop writes); each
system has its own round values. Only the part's geometry is converted.

| | Inch | Millimetre |
|---|---|---|
| Linear tolerances | US title block (section 5.0) | ISO 2768-m (section 5.0) |
| Fits | ANSI B4.1 (RC, LC, LN, FN) | ISO 286 (e.g. `H7/h6`) |
| Hole position defaults | `Ø.010` | `Ø0.25` |
| Tight-tolerance warning | ±.001" | ±0.025 mm |
| Number style (ASME Y14.5) | No leading zero; trailing zeros show precision: `.250` | Leading zero; no trailing zeros: `0.25` |

**Manual correction:** the assembly file can't always be read cleanly (missing
parts, fasteners modelled as simple cylinders, odd naming). The user can tell
the chat agent what it got wrong, for example "face F003 bolts to the frame" or
"F012 and F013 are dowel holes", and the agent turns that into overrides
(`datums.assembly.manual_mates`, `datums.user_selected`). Manual input always wins
over detection.

---

## 2. Settings that apply to both modes

| Setting | Meaning | Level | Default |
|---|---|---|---|
| `inspection.cmm` | A checkbox in the UI: **"Coordinate measuring machine (CMM)"**. Checked: the part is inspected on a CMM. Unchecked: on an inspection table (surface plate), which decides whether faces with bosses can be datums (section 3.1) and favours three faces at right angles. | key | `true` (checked) |
| `dimensions.explicit_tolerances` | Every dimension carries its own tolerance on the callout (e.g. `1.250 ±.005`), instead of relying on the title block. | key | `true` |
| `dimensions.decimal_places` | Decimal places for dimensions written with their own tolerance. | key | inch: `3` (`.XXX`, `±.005`); mm: `2` (`0.25`) |
| `units` | `inch` or `mm`, fixed by the profile. The run's units are confirmed by the user every time (section 1.1) and choose which profile applies; they are not a setting to override inside a profile. | (chosen at upload) | from the file, confirmed by the user |
| `datums.setup` | Who picks and tolerances the datums: `automatic`, `identify` or `manual` (section 2.1). | key | `automatic` |
| `datums.user_selected` | The user's datums, e.g. `{"A": "F003", "B": "F010", "C": "F011"}`. Used by `identify` and `manual`. | key | none |

### 2.1 Datum setup

| Setup | Who picks A, B, C | Who tolerances them |
|---|---|---|
| **Automatic** | The program | The program |
| **Identify** | The user | The program |
| **Fully manual** | The user | The user, with dropdowns for control, tolerance, modifier (MMC, LMC, RFS) and datum references |

Fully manual covers **only A, B and C**. The program always tolerances the rest
of the part; this is not a drawing editor.

**MMB and LMB** (maximum / least material boundary) are the Ⓜ and Ⓛ written
after a *datum letter*, e.g. `|⟂|.010|AⓂ|` on a plane B when A is a hole. They
let the part shift as the datum feature departs from that boundary, which suits
fixed-pin gauges and is rarely used on a CMM. They are offered only in fully
manual, and only when the referenced datum is a feature of size. The program
itself always references datums without them (RMB).

Settings: `datums.manual.A`, `.B`, `.C` [advanced].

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

Ranking weights: `datums.selection.weight_*` [advanced].

**Cylinders.** A full 360° hole or boss is a candidate if it is long enough to
hold an axis steady: `datums.selection.cylinder_min_length_ratio`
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
    Setting: `datums.selection.prefer` [advanced], `planes` or `holes`, default `planes`.

The result carries a warning that the datums were chosen without assembly
context.

### 3.3 Requirements for any datum reference frame

These apply in every mode and setup, and the engine checks them before it
writes any callout.

1. **The frame must be valid.** Together, A, B and C must stop all six ways the
   part can move (three slides, three rotations). For three planes, that means
   their normals must not all be parallel to one plane: three side walls of a
   hexagonal prism are pairwise non-parallel, but they leave the part free to
   slide along the prism's axis. For holes: B's axis must be perpendicular
   to a planar A, and C must stop rotation about B (a second hole off B's
   axis, or a plane that doesn't contain B's axis direction). If no valid frame can be built, the engine says so and
   writes no datum-referenced callouts; it never outputs an invalid frame.
2. **Planar A, B and C are at right angles to each other** when the part allows
   it. Otherwise they must still be a non-parallel set that meets 1.
3. **Prefer faces on the part's outer boundary, as a loose guideline.** A plane
   is *outer* when all of the part lies on one side of it: it sits on the part's
   bounding box. The guideline is applied **one direction at a time**: among
   planes facing the same way, an outer plane beats an inner one, unless every
   outer plane facing that way is small, under
   `datums.selection.outer_min_area_ratio` [advanced] of the largest plane
   facing that way. It never makes an outer face in another direction beat the
   largest, most important mating face.

   Example, NIST CTC 1: the large top face is A, as NIST chose, though a hex
   boss and other features stand above it. The only outer face facing up is
   the top of the tallest feature, 3% of the top face's area. The four feet on
   the bottom are outer, but face the other way, so they don't compete.

   The engine can't judge whether a face is "illogical" (for example a
   cosmetic face). The user corrects that with the "identify" datum setup or
   in chat.

In assembly mode, the functional datums from section 4.4 stand, as long as they
meet requirement 1. Requirements 2 and 3 only break ties there.

---

## 4. Assembly mode: datums and callouts from function

### 4.1 Find the part in the assembly

1. **Locate every instance** of the uploaded part in the assembly. A part used
   four times appears four times, each with its own position. Match by product
   name first, then confirm by geometry (same face count and bounding box), since
   names often differ between files. If no match is found, warn and fall back to
   part mode.
2. **Find the neighbours** of each instance: every other part whose geometry
   touches or comes within `datums.assembly.contact_tolerance` [advanced], default
   `.002` inch / `0.05` mm.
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

`datums.assembly.mounts_to` [key]: the part ours mounts to, if the engine can't tell
(default: the neighbour with the largest contact area).

### 4.4 Choosing A, B, C in assembly mode

Datums follow how the part is located when assembled, **whatever kind of
feature that is**:

- **A:** the primary mounting surface (importance 1).
- **B, C:** the features that locate and clock the part (importance 2 and 3),
  in the order they constrain it. They may be planes (the part pushes against
  a shoulder and a stop), holes (dowels), or one of each.
- A turned part located on two bearing journals uses their common axis **A-B**
  instead. Setting: `datums.selection.allow_common_axis` [advanced], default `true`.
- If `inspection.cmm = false` and the functional datums can't be
  fixtured on a table, warn. Don't silently swap datums: the functional
  choice stands, and the user decides.

### 4.5 Controls on the datum features themselves

| Datum feature | Callout | Setting |
|---|---|---|
| **A, plane** | Flatness, no datum reference. | `datums.controls.a_flatness` |
| **B, plane** | Perpendicularity to A. | `datums.controls.b_tolerance` |
| **B, hole or boss** | Size + perpendicularity of its axis to A. | + `datums.controls.b_material_condition`, default RFS |
| **C, plane** | Perpendicularity to A and B. | `datums.controls.c_tolerance` |
| **C, hole** | Size + position to A and B. | + `datums.controls.c_material_condition`, default RFS |

---

## 5. Where tolerance values come from

The engine never invents a number. Every value is in the profile:

- **Hole and fastener tolerances:** one default position tolerance,
  `holes.position` [key], covers every fastener hole. `holes.tapped.value` and
  `holes.clearance.value` [advanced] replace it for one hole type. These are
  shop standards, not derived by formula. v0.1 defaults: tapped hole RFS and clearance hole at MMC,
  both `Ø.010` in the inch profile and `Ø0.25` in the mm profile. Expected to
  change once we have shop data.
- **Hole position zones are diametral** (a cylinder of diameter `t` around the
  true position), written `Ø t`. The alternative, a rectangular zone with
  separate ± limits in two directions, is not used by default.
  Setting: `holes.zone_shape` [advanced], `diameter` (default)
  or `rectangular`.
- **Fit sizes** (shaft in hole): fit classes from the profile, e.g.
  `dimensions.fits.locating` [key], `.press` and `.running` [advanced]. The profile names its fit standard in
  `dimensions.fits.standard` [advanced]: **ANSI B4.1** in the inch profile (RC
  running fits, LC locational clearance, LN locational interference, FN force
  fits, e.g. `LC2`) and **ISO 286** in the mm profile (e.g. `H7/h6`). Other
  standards can be added later without changing the schema's shape.
- **Linear dimensions:** the US title block in the inch profile, ISO 2768-m in
  the mm profile (section 5.0).
- **Form and orientation** (flatness, perpendicularity, parallelism) and the
  general profile note: one default value each, in the profile's units
  (section 5.2).

### 5.0 Linear tolerances: US title block (inch) and ISO 2768-m (mm)

**Inch profile: US title block.**

Most US shops still print a default tolerance block on the drawing, where the
tolerance of a dimension follows the number of decimal places it is written
with:

| Written as | Tolerance (v0.1 default) |
|---|---|
| `.X` | ±.020 |
| `.XX` | ±.010 |
| `.XXX` | ±.005 |
| Angles | ±0.5° |

Setting: `dimensions.tables.title_block` [advanced], inch profile only. These are common
values from industry practice, accepted as v0.1 defaults.

**Millimetre profile: ISO 2768-m.** Metric shops expect the general tolerances
of ISO 2768-1, class m (medium), where the tolerance follows the size of the
dimension rather than its decimal places:

| Nominal size (mm) | 0.5–3 | over 3–6 | over 6–30 | over 30–120 | over 120–400 | over 400–1000 | over 1000–2000 | over 2000–4000 |
|---|---|---|---|---|---|---|---|---|
| Tolerance (mm) | ±0.1 | ±0.1 | ±0.2 | ±0.3 | ±0.5 | ±0.8 | ±1.2 | ±2 |

Setting: `dimensions.tables.linear` [advanced], mm profile only, as
`[upper bound of nominal size, tolerance]` pairs. The class (`f`, `m`, `c`,
`v`) is a separate setting, `dimensions.tables.linear_class` [advanced], default `m`.
Angles follow ISO 2768-m by the length of the shorter side: up to 10 mm ±1°,
10–50 mm ±0°30′, 50–120 mm ±0°20′, 120–400 mm ±0°10′, over 400 mm ±0°5′
(`dimensions.tables.angular` [advanced]).

As in the inch profile, every dimension still carries its own tolerance by
default, and the ISO 2768-m note is printed as the fallback.

In practice each dimension still carries its own tolerance, so the engine
writes **every dimension with an explicit tolerance** by default
(`dimensions.explicit_tolerances = true`). The title block is still printed as
a general note, as a fallback for anything without its own tolerance.

### 5.1 What a machine shop can hold

Typical shop capability, used to warn when a tolerance from the profile or the
user is hard to make. The mm column uses round metric values close to the inch
ones, not exact conversions:

| Inch | Millimetre | Difficulty |
|---|---|---|
| ±.005" (position zone Ø.010") and looser | ±0.1 mm and looser | Easily achievable in a normal machine shop |
| ±.005" down to ±.001" | ±0.1 down to ±0.025 mm | Progressively harder, costlier |
| ±.001" (zone Ø.002") | ±0.025 mm | Tight |
| ±.0001" | ±0.0025 mm | Borderline unachievable: needs temperature control and stress relief in fixturing |

Setting: `general.warnings` [advanced]. Tolerances at or beyond these limits are
allowed but produce a warning in the result:

| | Inch | Millimetre |
|---|---|---|
| Tight, at or below | `.001` | `0.025` |
| Loose, at or above | `.100` | `2.5` |
| Angles | 0.1° and 5° | 0.1° and 5° |

Zero tolerance at MMC or LMC, and values from a standard's own table (ISO
2768-m goes down to ±0°05'), are not flagged. Only zero at RFS and negative
values are refused. The engine never loosens a value on its own.

### 5.2 v0.1 values

The two profiles in `standards/profiles/`. The mm values are round metric
numbers close to the inch ones, not conversions. Datum tolerances loosen from A
to C, because each datum is measured from the ones before it.

| Setting | Inch | Millimetre |
|---|---|---|
| Flatness of A (`datums.controls.a_flatness`) | .002 | 0.05 |
| B to A (`b_tolerance`), RFS | .003 | 0.08 |
| C to A and B (`c_tolerance`), RFS | .005 | 0.12 |
| Fastener hole position (`holes.position`) | Ø.010 | Ø0.25 |
| Shaft, pin and boss position | Ø.005, modifier by fit | Ø0.12, modifier by fit |
| Bearing and press-fit bore position | Ø.002 RFS | Ø0.05 RFS |
| Slot, tab and keyway position | .010 MMC | 0.25 MMC |
| Journal total runout | .002 | 0.05 |
| Mating plane profile | .005 | 0.12 |
| Opposite face parallelism | .003 | 0.08 |
| General profile, all over | .020 (the ±.010 of a 2-place dimension) | 0.5 |
| Locating fit | LC2 | H7/h6 |
| Press fit | FN2 | H7/s6 |
| Running fit | RC4 | H8/f7 |
| Decimal places | 3 | 2 |
| Contact distance (assembly) | .002 | 0.05 |
| Datum ranking weights: exposure, spread, right-angle faces | 0.5, 0.3, 0.2 | same |
| Tapped hole projected height without an assembly | blank: no Ⓟ, with a warning | same |

H7/h6 is the closest ISO match for LC2. H7/g6, used as an example earlier, is a
sliding fit and a little looser.

---

## 6. Callouts by feature role

Every feature of size gets a **size tolerance of some kind**: nominal ±
tolerance, a fit class, or basic dimensions plus a profile callout (as for
polygons below). It also gets a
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
- In part mode there is no mating part: use `holes.tapped.projected_height`
  if the profile sets one. Otherwise leave Ⓟ off and warn.
- Setting: `holes.tapped.projected` [advanced], default `true`.

**Which holes are tapped?** A CAD file often shows a tapped hole as a plain
cylinder, and its size doesn't settle it: Ø.201 is both the tap drill for
1/4-20 and a free-fit clearance hole for a #10 screw. So the engine doesn't
guess from size:

- **Assembly mode:** read it from the screw that threads into the hole.
- **Part mode, or to correct the engine:** the user marks the tapped holes and
  gives the thread (`holes.tapped.selected` [advanced]). Any hole not marked is
  treated as a clearance hole, and the result says so in a warning.

**Zero position tolerance at MMC** (`|⌖|Ø.000Ⓜ|A|B|C|`) is allowed on clearance
holes. All the tolerance then comes from the hole's size: a Ø.250 ±.005 hole
always clears a .245 boundary. It is refused at RFS, where nothing
supplies the tolerance.

**Orientation** (`holes.orientation` [advanced], off by default) adds a
perpendicularity callout. It must be tighter than the position tolerance, which
already limits tilt.

Patterns of identical holes with the same role are called out once: `4× Ø9 ±0.1 |⌖|Ø0.25Ⓜ|A|B|C|`.
Tolerances are **not** split between mating parts by formula. Each hole type
gets its own shop value (section 5).

### 6.2 Other features

| Feature role | Callout | Modifier | Setting |
|---|---|---|---|
| **Shaft, pin or boss fitting into another part** | `Ø size` + `|⌖|Ø t Ⓜ|A|B|` (add C if clocking matters) | MMC for clearance fits, RFS for press and location fits | `dimensions.features.shaft` |
| **Bearing or press-fit bore** | `Ø size` (fit class) + `|⌖|Ø t|A|B|` | RFS | `dimensions.features.bore` |
| **Rotating shaft journals** | `Ø size` + total runout `|⌰| t |A-B|` | none | `dimensions.features.journal_runout` |
| **Keyway, key slot** | Width + `|⌖| t Ⓜ|A|B|` on the slot's centre plane | MMC | `dimensions.features.slot` |
| **Slot or tab** | Width + `|⌖| t Ⓜ|A|B|C|` on its centre plane | MMC | `dimensions.features.slot` |
| **Mating plane, not a datum** (stop, shoulder) | Profile of a surface `|⌓| t |A|B|C|` | none | `dimensions.features.mating_plane_profile` |
| **Face opposite A** (thickness) | Size only, plus `|∥| t |A|` if it mates | none | `dimensions.features.opposite_face_parallelism` |
| **Regular polygon boss or pocket** (e.g. a hexagon) | Basic side length with a count, e.g. `6X 57.74` in a box, plus profile of a surface `|⌓| t |A|B|C|` marked `TYP` | none | `dimensions.features.polygon_profile` |
| **Non-mating features** | Nothing individual. Covered by the general note: `UNLESS OTHERWISE SPECIFIED: ⌓ t ALL OVER |A|B|C|`. | | `general.profile_tolerance` [key] |

Each of these settings holds a tolerance value and, where the table shows a
choice, a modifier. All are [advanced] except the general profile tolerance.
Every rule also has an on/off switch under `general.rules` [advanced]. The
values are in section 5.2.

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
| Units | Both inch and mm. Detected from the file and a size check, then confirmed by the user every run (section 1.1). The confirmed units pick the profile, and every later choice follows from them. Replaces the earlier "inch by default". Decided in C2. |
| Metric linear tolerances | ISO 2768-m for now. Decided in C2. |
| Profiles in C3 | Two: inch (US title block, ANSI B4.1) and mm (ISO 2768-m, ISO 286), both ASME Y14.5-2018. Decided in C2. |
| Hole position values | Ø0.010 for both tapped and clearance holes in v0.1; will change later. Diametral zones by default. |
| Linear tolerances | US title block (`.X ±.020`, `.XX ±.010`, `.XXX ±.005`, angles ±0.5°), with every dimension carrying its own tolerance. Default 3 decimal places (Carter would usually use 2; 3 is fine for now). |
| Gear teeth | Out of scope for v0.1. Test on simple parts such as NIST CTC 1. |
| Other feature roles | One profile rule per role in section 6.2 (shaft, bore, journal runout, slot, mating plane), each with its own switch and value. Decided in C2. |
| Fit classes | ANSI B4.1 (inch) for v0.1. Longer term the tool shouldn't be tied to one fit standard: the profile names its standard, so ISO 286 and others can be added. Decided in C2. |
| Settings layout | Five sections: Inspection, Datums, Dimensions and features, Holes, Everything else. 11 settings on the main screen, the rest under advanced. Decided in C2. |
| Datum setup | Automatic, identify only, or fully manual. Manual covers A, B and C only. MMB/LMB only in manual. Decided in C2. |
| Datum holes | RFS by default on B and C: easier to inspect on a CMM. Decided in C2. |
| Tapped holes | From the assembly, or marked by the user. Never guessed from drill size. Decided in C2. |
| Tolerance limits | Warn, don't block, at or beyond .001 to .100 inch, 0.025 to 2.5 mm, 0.1° to 5°. Decided in C2. |
| Zero tolerance at MMC | Allowed. Decided in C2. |
| v0.1 values | As in section 5.2, for both profiles. Decided in C3. |
| Tapped hole marking | Must give the thread size. Decided in C3. |
| CTC 1 answer key | Tested twice: profile defaults (B and C planes), and `prefer = holes` with NIST's B and C. Values are never compared with NIST's. Features NIST controls individually may be covered by the general profile note. Decided in C4. |
| Datum reference frame | Always valid. Planar A, B, C at right angles when possible, otherwise non-parallel. Outer faces (on the bounding box) are a loose preference, applied one direction at a time; the largest, most important mating face can still be A (section 3.3). Decided in C4. |
| Every face accounted for | Each face is covered by its own callout or by the general profile note, and the result says which. Decided in C4. |
| Features of size | Every one gets a size tolerance of some kind. A regular polygon such as a hexagon gets basic side lengths (`6X`) and a profile callout marked TYP. Decided in C4. |
