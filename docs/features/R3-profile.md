# R3-profile: settings form on Carter's profile schema

| | |
|---|---|
| **Owner** | Rahul |
| **Branch** | `feature/R3-profile` (stacked on `feature/R4`) |
| **PR** | [#9](https://github.com/agilan123/GDTTracker/pull/9) |
| **Status** | Ready for review |
| **Contracts touched** | None changed. `contracts/CHANGES.md`: R3 note updated, plus an optional `x-visible-when` proposal for Carter. `contracts/README.md`: `profile.schema.json` marked as added |

## Summary

The GD&T settings form now runs on Carter's real `contracts/profile.schema.json`
(C2, merged as #8), and the UI-side stand-in is deleted. Running his schema
through the form showed six rough spots, all fixed here: long options
overlapping their label, dropdowns with no default looking chosen, `null` in
empty JSON boxes, a literal "in/mm" unit, raw "must match else schema"
messages, and number boxes that couldn't be emptied. Settings saved under the
stand-in's names are dropped on load. The R4 table also learns Carter's
`profile_surface` and `profile_line` names.

## Why

Finishes R3 against the real contract, the follow-up listed in C2's report
("R3 (Rahul): switch `gdt.json` to this schema, delete the stand-in … show the
real unit") and in my review of #8. It's a second PR for R3, so the branch has
a suffix, as the README's workflow says.

## What changed

| File | Change |
|---|---|
| `ui/plugins/gdt.json` | `settings_schema` → `contracts/profile.schema.json` |
| `ui/plugins/schemas/gdt-profile.draft.schema.json` | **Deleted** (the stand-in) |
| `ui/src/components/SettingsPanel.tsx` | Buttons only when options fit (≤ 3, ≤ 18 characters in all); "Not set" in dropdowns with no default; empty JSON boxes; real unit; optional numbers can be emptied ("—"); old saved names dropped |
| `ui/src/settings/fields.ts` | `displayUnit` ("in/mm" → the profile's unit) and `pruneOverrides` |
| `ui/src/settings/validate.ts` | `if`/`then`/`else` errors no longer shown (the setting's own error explains it); a single allowed value says "Must be RFS here"; option lists say "Not one of the allowed values" instead of naming the first option |
| `ui/src/renderers/result.ts` | `profile_surface`, `profile_line` symbols |
| `ui/src/settings/settings.test.ts` | Rewritten for Carter's schema, plus tests for each fix |
| `ui/e2e/r3-settings.spec.ts` | Rewritten for Carter's setting names, plus 7 tests for the fixes |
| `ui/e2e/docs.spec.ts`, `docs/ui/img/r3-*.png` | R3 screenshots on the new schema |
| `docs/ui/R3-settings.md`, `ui/TESTING.md` | Updated for the new schema and behaviours; two new screenshots of Carter's rules in the form |
| `docs/ui/WALKTHROUGH.md` | **New.** Step by step through the whole app (R1 to R4 on Carter's schema): what you see, what the code does, and why |
| `contracts/README.md`, `contracts/CHANGES.md` | Status and R3 note; `x-visible-when` proposal |

## How it works

- **Units.** Carter's lengths say `"x-unit": "in/mm"`, meaning "the profile's
  unit". The form reads the profile's `units` (`inch` by default) and shows
  `in` or `mm`.
- **Buttons or dropdown.** A segmented control is used only when it fits
  beside the label: up to 3 options with 18 characters in all. MMC / LMC / RFS
  (9) stays buttons; Flatness / Straightness / Cylindricity (32) becomes a
  dropdown.
- **Not set.** A setting with no `default` is blank on purpose. Its dropdown
  starts at "Not set", its number box shows "—", and emptying it again removes
  the override instead of showing an error.
- **Errors from conditional rules.** For `{ "value": 0, "material_condition": "RFS" }`
  on clearance holes, Ajv reports both "value must be > 0" and "must match else
  schema". The form shows only the first, on the setting it's about: "Must be
  more than 0".
- **Old saved values.** On load, overrides at paths the schema doesn't have
  are dropped (JSON settings' contents are kept), and the cleaned overrides are
  saved. `{ "units": "mm", "rules": {…}, "inspection": { "cmm": false } }`
  becomes `{ "inspection": { "cmm": false } }`.

![Settings on Carter's schema](../ui/img/r3-key-light.png)

![Zero tolerance at RFS](../ui/img/r3-holes-rule.png)

For the whole app, step by step, see **[docs/ui/WALKTHROUGH.md](../ui/WALKTHROUGH.md)**.

## How to run it

```sh
cd ui
npm install
npm run dev            # http://localhost:5173, settings in the sidebar
npm run test:all
```

## Verification

| Check | Command | Result |
|---|---|---|
| Unit tests | `npm test` | 89 passed |
| Browser tests | `npm run test:e2e` | 49 passed (R3: 20, of which 7 new) |
| Screenshots | `npm run docs:screenshots` | 19 passed (2 new images) |
| Type check and build | `npm run build` | Clean |
| Lint | `npm run lint` | Clean |

## Limits and known issues

- **Settings don't hide by datum setup yet.** Carter asked for this; it needs
  the schema to say when a setting applies. Proposed as `x-visible-when` in
  `contracts/CHANGES.md`.
- **Defaults are inch.** The form should start from the chosen profile's
  values once profiles load (C3, A5).
- **No units confirmation yet.** Carter's proposal has the user confirm the
  part's units every run; that belongs with the run in R5.
- **Tapped holes and mates are JSON boxes** until there's a picker (R6).

## Follow-ups

- **C3 (Carter):** write `material_condition` next to every zero tolerance.
- **R5:** units confirmation; refuse to run while settings have errors.
- **R6:** pick holes and faces on the 3D part instead of typing feature ids.

## Reviewer notes

- **Carter:** does the form match your schema's intent? Is `x-visible-when` the
  shape you'd want?
- Merge order: #4, #6, #7, then this.
