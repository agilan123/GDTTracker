# GD&T rule catalogue (ASME Y14.5-2018)

**Status:** first pass (draft by Claude from Carter's direction, for Carter to check).
**Task:** C1, with the datum policy from C6 folded in.

This file says, in plain language, how the engine should decide what GD&T a
part gets. `contracts/profile.schema.json` is generated from it. Every number
or choice the engine needs is a **setting** in the profile, marked
**[key]** (a normal user may change it) or **[advanced]**.

## Glossary for non-GD&T readers

| Term | Meaning |
|---|---|
| **Datum** | A reference that measurements start from, labelled A, B, C. On the real part it is a physical feature (a face or a hole) that sits against a fixture. |
| **Datum reference frame (DRF)** | The coordinate system built from A, B and C. A (primary) removes 3 degrees of freedom, B (secondary) 2, C (tertiary) the last 1. |
| **Feature of size (FOS)** | A feature with a size you can measure across: a hole, a shaft, a slot, a tab. A flat face is *not* a feature of size. |
| **Feature control frame (FCF)** | The boxed callout, e.g. `|⌖|Ø0.4Ⓜ|A|B|C|`: characteristic, tolerance zone, modifier, datums. |
| **MMC / LMC / RFS** | Maximum material condition (smallest hole, largest shaft), least material condition, regardless of feature size. MMC gives "bonus" tolerance as the hole grows and suits clearance fits checked with a gauge. |
| **Rule #1 (envelope)** | In ASME, the size limits of a feature of size also limit its form. A shaft at MMC must be perfectly straight. |
| **Mating feature** | A feature that touches or fits into a feature on another part in the assembly. |

---

## 1. The process, in order

1. **Read the part** and find its features: planes, cylinders, slots (engine).
2. **Qualify datum candidates** (section 2): features that *could* serve as a datum.
3. **Read the assembly**, if one is given, and find each feature's mating partner and
   its role (section 3).
4. **Choose A, B, C** from the candidates, preferring the features that locate the
   part in the assembly (section 4).
5. **Rank the remaining features by assembly importance** and give each the
   callout its role calls for (sections 5 and 6).
6. **Everything left over** gets the general profile note.

The principle behind it: **datums and callouts follow function.** A datum is the
feature the part is located by when assembled, and every callout says how
another feature must sit relative to it so the assembly works.

---

## 2. Datum candidates

A feature is a datum candidate only if a fixture can contact it reliably.

### 2.1 Planar candidates

A planar face (or a set of coplanar faces merged into one feature) qualifies when:

| Test | Why | Setting |
|---|---|---|
| **No protrusions.** No material of the part lies beyond the plane on its outward side, within the plane's outline. | A surface plate or mating part must be able to sit flat on it. A boss sticking out of the face would hold it off. | `datums.candidates.plane.require_unobstructed` [advanced], default `true` |
| **Large enough.** Area ≥ a fraction of the largest planar face. | Small faces rock. They give a poor, unrepeatable datum. | `datums.candidates.plane.min_area_fraction` [advanced], default `0.10` |
| **Spread out.** The face's extent in its two in-plane directions is ≥ a fraction of the part's size in those directions. | A long thin strip constrains rotation badly. | `datums.candidates.plane.min_extent_fraction` [advanced], default `0.25` |
| **External.** The outward normal points out of the part's material. | Faces at the bottom of pockets are hard to reach with a fixture. | `datums.candidates.plane.allow_pocket_floors` [advanced], default `false` |

Faces interrupted by holes still qualify. The merged feature counts as one datum
feature.

### 2.2 Cylindrical candidates

A cylinder (hole or boss/shaft) qualifies when:

| Test | Why | Setting |
|---|---|---|
| **Full 360°.** | A partial cylinder (a fillet, a slot end) does not define an axis on its own. | fixed |
| **Long enough.** Length ÷ diameter ≥ a minimum. | A short cylinder cannot hold an axis steady. A secondary or tertiary datum needs less length, because the primary has already set its orientation. | `datums.candidates.cylinder.min_length_ratio_primary` [advanced], default `1.0`; `..._secondary` [advanced], default `0.3` |
| **Perpendicular to, or coaxial with, a planar candidate** (for B and C). | B and C must work with A to build a frame. | angle tolerance `datums.candidates.angle_tolerance_deg` [advanced], default `0.5` |

### 2.3 Not candidates in v0.1

Freeform and conical surfaces, spheres, and threads (a thread is located by its
pitch diameter, which the geometry does not carry). Datum targets (points, lines
or areas on castings) are noted as a gap for C5/C6.

---

## 3. Reading the assembly

**This is new compared with the README plan.** The engine currently takes one
part. See section 8 for what it changes in the contracts.

From an assembly (a STEP assembly, AP242 or AP214, holding several parts and
their placements), find for each feature of our part:

| Relationship | How to detect it | What it tells us |
|---|---|---|
| **Planar contact** | A face of another part is coplanar with ours, normals opposite, outlines overlap. | This face is a **mounting** or **stop** face. |
| **Cylindrical fit** | A cylinder of another part is coaxial with ours, diameters within a tolerance. | A **shaft in a hole**. The diameter difference says what kind of fit: clearance, transition or press (see 6.2). |
| **Fastener** | A screw, bolt or pin passes through a hole of ours (a coaxial cylinder of a part whose name or shape marks it as a fastener). | A **fastener hole**: clearance (bolt passes through) or threaded or press (bolt or pin is held). |
| **No partner** | None of the above. | A **non-mating** feature: it needs only general control. |

### 3.1 Assembly importance, highest first

1. **Primary mounting face:** the largest planar contact with the part we mount
   to (the "base" or parent part).
2. **Locating features:** pins, pilots, spigots and bores that fix the part's
   position on the mounting face.
3. **Clocking feature:** a second pin, slot or flat that stops rotation.
4. **Functional interfaces:** bearing bores, shafts, sealing faces, gear seats;
   the features that make the product work.
5. **Fastener patterns:** clearance and threaded holes.
6. **Secondary contact faces:** stops, shoulders, faces other parts sit against.
7. **Non-mating features:** everything else.

The engine assigns callouts in this order, so the most important features always
get the tightest, most explicit control, and get it relative to the right datums.

Setting: `assembly.parent` [key]: which part ours mounts to, if the engine
cannot tell (default: the largest part it contacts).

### 3.2 Without an assembly

When only a part file is given (as with the NIST test parts, which are single
parts), the engine falls back to geometry alone: section 4.2. The output
must then say so in `warnings`, because the datums are a guess about function.

---

## 4. Choosing datums A, B, C

### 4.1 With an assembly

| Datum | Choice | Typical result |
|---|---|---|
| **A** (primary) | The primary mounting face (importance 1), if it is a candidate. | The flat face the part is bolted down on. |
| **B** (secondary) | The main locating feature (importance 2), if it is a candidate. Prefer a feature of size (a pilot bore or a pin hole) to a plane. | A dowel-pin hole or a pilot diameter perpendicular to A. |
| **C** (tertiary) | The clocking feature (importance 3), if needed. | A second pin hole (often slotted), or a side face against a stop. |

If B is a cylinder coaxial with the whole part's function (a shaft, a turned
part), C may not be needed: rotation about the axis does not matter. The
engine should then use only **A|B**.

**Exception, shafts and turned parts:** when the functional interfaces are two
bearing journals, the datum is often the **common axis A-B** of the two
journals, not a face. Setting: `datums.allow_common_axis` [advanced], default `true`.

### 4.2 Geometry only (fallback)

Rank the candidates and take the best that build a valid frame:

- **A:** the planar candidate with the largest area, ties broken by the one with the
  most holes perpendicular to it (holes going through a face suggest it bolts down).
- **B:** two equal holes perpendicular to A, chosen in the direction of the part's
  longest side (this matched NIST's choice on CTC 1). Otherwise a single
  cylinder perpendicular to A. Otherwise the largest plane perpendicular to A.
- **C:** the second hole of that pair, else the largest plane perpendicular to both A
  and B.

Setting: `datums.strategy` [key], one of `assembly` (4.1, fallback to 4.2),
`geometry` (4.2 only), `user` (`datums.user_selected`).
`datums.user_selected` [key] always wins.

### 4.3 Controls on the datum features themselves

| Datum feature | Callout | Setting |
|---|---|---|
| **A, plane** | Flatness. No datum reference. | `rules.datum_a_flatness` [key on/off], value from `tables.flatness` [advanced] |
| **B, plane** | Perpendicularity to A. | `rules.datum_b_orientation` |
| **B, hole or boss** | Size, plus perpendicularity of its axis to A at MMC: `|⟂|Ø t Ⓜ|A|`. | `rules.datum_b_orientation.material_condition` [key], default `MMC` |
| **C, hole** | Size, plus position to A and B: `|⌖|Ø t Ⓜ|A|B|`. | `rules.datum_c_location.material_condition` [key] |
| **C, plane** | Perpendicularity to A and B, or profile to A and B. | `rules.datum_c_location.plane_control` [advanced]: `perpendicularity` or `profile` |

**Datum references to a feature of size** (B and C when they are holes) carry a
modifier saying how the gauge treats them: Ⓜ (MMB, a fixed pin, simple
gauge), or no modifier (RMB, an expanding pin that centres exactly).
Setting: `datums.feature_of_size_reference` [advanced], default `MMB` for
clearance-fit locators, `RMB` for press-fit and centring locators.

---

## 5. Callouts by feature role

Every feature of size gets its **size** (nominal ± tolerance, from the fit or from
`tables.linear`) **plus** a geometric control for its **location** or
**orientation** relative to the datums. A size alone never fixes where a
feature is. Under Rule #1 the size limits also control its form, so form
callouts are added only when function demands more than that.

| Feature role | Callout | Datums | Modifier |
|---|---|---|---|
| **Pattern of clearance holes** (bolts pass through) | `n× Ø size` + `|⌖|Ø t Ⓜ|A|B|C|` | full frame | MMC |
| **Threaded or press-fit holes** (fastener is fixed in this part) | Thread or size + `|⌖|Ø t Ⓜ|A|B|C|` with **projected tolerance zone** Ⓟ equal to the mating part's thickness | full frame | MMC, Ⓟ |
| **Shaft, pin or boss that fits into another part** | `Ø size` + `|⌖|Ø t Ⓜ|A|B|` (or `A|B|C` if clocking matters) | the frame it is located by | MMC for clearance fits, RFS for press and transition fits |
| **Bearing or press-fit bore** | `Ø size` (from the fit class) + `|⌖|Ø t|A|B|` RFS. Add cylindricity if the bearing maker requires it. | frame | RFS |
| **Rotating shaft journals** | `Ø size` + `|↗↗| t |A-B|` total runout to the common axis of the bearing journals | A-B | none (runout is always RFS) |
| **Slot or tab** (width is a feature of size) | `width` + `|⌖| t Ⓜ|A|B|C|` on its centre plane | frame | MMC |
| **Mating plane, not a datum** (a stop or a shoulder) | `|⌓| t |A|B|C|` profile of a surface (locates and orients it) | frame | none |
| **Face opposite datum A** (thickness) | Size between them. Add `|∥| t |A|` only if it mates. Rule #1 already limits it within the size. | A | none |
| **Side faces** | `|⟂| t |A|` if they mate, else covered by the general note | A (and B) | none |
| **Non-mating features** | Nothing individual. The general profile note covers them. | | |

**Note on the 2018 edition:** concentricity and symmetry were **removed** in
Y14.5-2018. The engine must never output them. Use position (RFS or MMC) or
runout instead.

### 5.1 Grouping into patterns

Features of the same kind, size and direction that play the same role in the
assembly (for example, all mate with the same bolt pattern) are called out
**once** as a pattern: `4× Ø9 …`. Grouping by geometry alone (README) is the
fallback when there is no assembly.

---

## 6. Where the tolerance values come from

The engine never invents a number. In order of preference:

### 6.1 Fastener formulas (when the assembly gives the fastener size)

| Case | Position tolerance (diameter, at MMC) | Setting |
|---|---|---|
| **Floating fastener** (bolt passes through clearance holes in both parts, nut on the end) | `T = H − F` for each part | |
| **Fixed fastener** (bolt threads into, or pin presses into, one part) | `T = (H − F) / 2` per part, split equally. Use a projected zone on the fixed part. | `rules.fastener.fixed_split` [advanced], default `0.5` |

`H` is the clearance hole's diameter at MMC (its smallest), `F` the fastener's
diameter at MMC (its largest).

### 6.2 Fit classes (shaft in hole)

The size tolerances of a mating shaft and hole come from an ISO 286 fit chosen by
the role: `H7/g6` for a sliding locating fit, `H7/h6` for a close location fit,
`H7/p6` for a press fit. Setting: `rules.fits.default_locating` [key], default
`H7/h6`; `rules.fits.press` [advanced], default `H7/p6`. The ISO 286 tables go
in the profile as data.

### 6.3 Shop default tables (no assembly data)

`tables.linear`, `tables.flatness`, `tables.perpendicularity` as in the README
draft: ISO 2768-mK. **These are shop defaults, not functional tolerances**
(C3 checks the values). Position tolerance without fastener data:
`rules.pattern_position.zone` = `size_band_x1` (position zone = the hole's total
size tolerance) [advanced].

### 6.4 General note

`UNLESS OTHERWISE SPECIFIED: ⌓ t ALL OVER |A|B|C|`, with `t` from
`rules.general_profile_note` [key on/off, advanced value].

---

## 7. Open questions for Carter

1. **Assembly input format:** a STEP assembly file, or a simple JSON mate list a user
   fills in? The STEP route is the real goal, but it is a lot of engine work and the
   NIST test parts are single parts with no assembly.
2. **"No protrusions":** is "nothing beyond the plane within its outline" the
   right test, or should a face with a small boss still count, using the
   largest clear sub-area?
3. **Datum B preference:** feature of size over plane. Agree?
4. **Fixed-fastener split:** equal (0.5), or weighted toward the threaded part?
5. **Fits:** are `H7/h6` and `H7/p6` the right defaults for your shop?

## 8. What this changes in the contracts (proposal, see `contracts/CHANGES.md`)

- **Profile:** new optional settings: `datums.candidates.*`,
  `datums.allow_common_axis`, `datums.feature_of_size_reference`,
  `datums.strategy` as an enum (`assembly` / `geometry` / `user`), `assembly.*`,
  `rules.fastener.*`, `rules.fits.*`. The README's `datum_b_perpendicular`
  becomes `datum_b_orientation`, plus a new `datum_c_location`: that is a
  **rename**, so all three must agree.
- **Engine input:** an optional assembly file beside the part.
- **Result:** per feature, an optional `role` (from section 3.1) and `mates_with`;
  per callout, the importance rank. All optional, so they don't break v0.1.
