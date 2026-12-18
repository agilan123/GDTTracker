# R3: Settings form

Each enabled plugin gets a settings form in the sidebar, generated
automatically from the JSON Schema its manifest names in `settings_schema`.
Nothing in the form is written by hand for GD&T.

For GD&T, the schema is Carter's **`contracts/profile.schema.json`** (task C2,
PR #8): 85 settings in five cards (Inspection, Datums, Dimensions and features,
Holes, Everything else), 11 of them key. Until C2 merged, the form ran on a
UI-side stand-in; that file is gone.

## Key settings (the default view)

| Light | Dark |
|---|---|
| ![Key settings, light](img/r3-key-light.png) | ![Key settings, dark](img/r3-key-dark.png) |

Only the 11 settings marked `"x-level": "key"` show by default: the CMM
switch, datum setup, your datums A, B and C, the part this one mounts to,
tolerance on every dimension, decimal places, the locating fit, the default
hole tolerance and the general profile tolerance.

**Units aren't a setting.** Each profile is either inch or mm, and the user
confirms the part's units on every run (Carter's proposal in
`contracts/CHANGES.md`; the confirm step comes with R5). Lengths show the
profile's unit: `in` for the default inch profile.

## Changing settings

![Changed settings and an error](img/r3-changed.png)

- **A blue dot** marks each changed setting. Click the dot to reset just that
  one.
- **"3 changed" and Reset** at the top count the changes and clear them all.
- **Errors show under the row** in plain words, e.g. "Must be at most 4" or
  "Not in the expected format". They come from the schema's own limits
  (`minimum`, `maximum`, `pattern`, …).
- **Changes are remembered** after a reload, per plugin.
- **Setting a value back to its default isn't a change.**
- **Settings with no default can be emptied again.** Carter left some blank on
  purpose, or for C3 to fill (e.g. "General profile tolerance"). Their number
  boxes show "—", dropdowns show "Not set", and emptying them means "not set",
  not an error.
- **Saved values the schema no longer has are dropped** when the form loads,
  e.g. settings saved under the stand-in's names. Everything else is kept.

## Advanced settings

![All settings in advanced mode](img/r3-advanced.png)

The **Advanced** switch shows everything, including `"x-level": "advanced"`
settings such as manual datum callouts, fits, feature tolerances, title-block
tolerances, rules on/off and warning limits. The choice is remembered.

At the bottom, **"Sent to the plugin"** shows the exact JSON the plugin will
receive. It holds only what you changed, as a JSON Merge Patch (RFC 7386), the
layering format in the README: base standard, then shop, then **user
overrides**. In the screenshot, the only change is "Prefer for B and C" =
holes, so that's all that's sent.

## Carter's rules in the form

| A conditional rule | Long options and "Not set" |
|---|---|
| ![Zero tolerance at RFS](img/r3-holes-rule.png) | ![Manual callout on A](img/r3-manual-a.png) |

Left: clearance holes at 0 with RFS. Carter's schema only allows zero at MMC
or LMC, so the form says "Must be more than 0" on the tolerance. Right: the
long Control options use a dropdown, which starts at "Not set" because the
setting has no default; blank number boxes show "—".

## How the schema becomes a form

| In the schema | In the form |
|---|---|
| `"type": "boolean"` | Switch |
| `"enum"`, or `"oneOf"` of `"const"` values with `"title"`s | Buttons (segmented control) for up to 3 options of 18 characters in all (MMC / LMC / RFS); otherwise a dropdown. With no `"default"`, the dropdown starts at "Not set" |
| `"type": "number"` or `"integer"` | Number box; `"x-unit"` adds a unit after it (`°`, …). `"in/mm"` shows the profile's own unit, from its `units` |
| `"type": "string"` | Text box; an empty box with no default means "not set" |
| `"type": "object"` with `"properties"` | A card (top level) or a sub-heading (nested) |
| Arrays and anything else | JSON text box |
| `"title"` / `"description"` | Row label / tooltip on the label |
| `"default"` | Starting value |
| `"readOnly": true` or `"const"` | Not shown (identity fields such as `id`) |
| `"x-level"` | `"key"` or `"advanced"`; inherited from the nearest parent; **advanced if missing anywhere** |
| `"$ref": "#/$defs/…"` | Followed; keywords next to the `$ref` override the target |
| `"if"` / `"then"` / `"else"` (e.g. zero only at MMC) | Checked; the message goes on the setting itself ("Must be more than 0", "Must be RFS here"), never "must match else schema" |

**For Carter:** put `"x-level"` on every setting, or on a group to cover
everything in it, and give each one a `"title"` (and a `"default"` unless it's
blank on purpose). Use `"x-unit"` for units. Nothing else is needed for the
form to work.

## Important to know

- **No profile picker yet.** The form starts from the schema's defaults. Picking
  a standard (`profiles_endpoint`) needs Agilan's `GET /v1/profiles` (A5).
- **Defaults are the inch profile's.** Carter's schema defaults are inch
  values. When profiles load (C3, A5), the form should start from the chosen
  profile's values instead.
- **Every setting shows, whatever the datum setup.** Datum A, B and C show
  even in "Automatic", and manual callouts even when not "Manual". Carter
  asked for these to hide by `datums.setup`; that needs a way for the schema
  to say "show when", proposed as a follow-up.
- **Invalid values are kept and flagged,** not blocked. R5 should refuse to run
  while a plugin's settings have errors.
- **Overrides aren't sent anywhere yet.** R5 sends them with each run; for now
  the placeholder reply says how many settings changed.

## Code

| Part | File |
|---|---|
| Schema → fields (types, levels, `$ref`) | `ui/src/settings/fields.ts` |
| Defaults, overrides (merge patch), diff | `ui/src/settings/values.ts` |
| Validation with readable messages | `ui/src/settings/validate.ts` |
| Finding a plugin's schema | `ui/src/settings/schemas.ts` |
| The form | `ui/src/components/SettingsPanel.tsx` |
| Saved overrides and the Advanced switch | `ui/src/plugins/persist.ts` |
| The schema (Carter) | `contracts/profile.schema.json` |
| Tests | `ui/src/settings/settings.test.ts`, `ui/e2e/r3-settings.spec.ts` |
