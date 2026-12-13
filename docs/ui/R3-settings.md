# R3: Settings form

Each enabled plugin gets a settings form in the sidebar, generated
automatically from the JSON Schema its manifest names in `settings_schema`.
Nothing in the form is written by hand for GD&T.

> **Stand-in schema.** Carter's `contracts/profile.schema.json` (task C2)
> doesn't exist yet, so the GD&T plugin points at
> `ui/plugins/schemas/gdt-profile.draft.schema.json`. That file copies the
> settings, levels and defaults from Carter's rule catalogue
> (`standards/RULES.md`, PR #5). When C2 lands, change one line in
> `ui/plugins/gdt.json` and delete the stand-in.

## Key settings (the default view)

| Light | Dark |
|---|---|
| ![Key settings, light](img/r3-key-light.png) | ![Key settings, dark](img/r3-key-dark.png) |

Only settings marked `"x-level": "key"` show by default: the ones a normal user
changes, such as units, the CMM checkbox, decimal places, forced datums,
hole-position tolerances and the locating fit.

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

## Advanced settings

![All settings in advanced mode](img/r3-advanced.png)

The **Advanced** switch shows everything, including `"x-level": "advanced"`
settings such as the size principle, title-block tolerances and datum-ranking
details. The choice is remembered.

At the bottom, **"Sent to the plugin"** shows the exact JSON the plugin will
receive. It holds only what you changed, as a JSON Merge Patch (RFC 7386), the
layering format in the README: base standard, then shop, then **user
overrides**. In the screenshot, the only change is "Prefer for B and C" =
holes, so that's all that's sent.

## How the schema becomes a form

| In the schema | In the form |
|---|---|
| `"type": "boolean"` | Switch |
| `"enum"`, or `"oneOf"` of `"const"` values with `"title"`s | Segmented control for up to 3 short options, otherwise a dropdown |
| `"type": "number"` or `"integer"` | Number box; `"x-unit"` adds a unit after it (`in`, `mm`, `°`) |
| `"type": "string"` | Text box; an empty box with no default means "not set" |
| `"type": "object"` with `"properties"` | A card (top level) or a sub-heading (nested) |
| Arrays and anything else | JSON text box |
| `"title"` / `"description"` | Row label / tooltip on the label |
| `"default"` | Starting value |
| `"readOnly": true` or `"const"` | Not shown (identity fields such as `id`) |
| `"x-level"` | `"key"` or `"advanced"`; inherited from the nearest parent; **advanced if missing anywhere** |
| `"$ref": "#/$defs/…"` | Followed; keywords next to the `$ref` override the target |

**For Carter:** put `"x-level"` on every setting, or on a group to cover
everything in it, and give each one a `"title"` and `"default"`. Use `"x-unit"`
for units. Nothing else is needed for the form to work.

## Important to know

- **No profile picker yet.** The form starts from the schema's defaults. Picking
  a standard (`profiles_endpoint`) needs Agilan's `GET /v1/profiles` (A5).
- **Units don't convert.** Switching Units to mm doesn't rescale the inch
  values; that's the engine's job when it applies the profile.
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
| Stand-in schema | `ui/plugins/schemas/gdt-profile.draft.schema.json` |
| Tests | `ui/src/settings/settings.test.ts`, `ui/e2e/r3-settings.spec.ts` |
