# Testing the UI

There are two kinds of tests:

| Kind | Tool | What it checks | Where |
|---|---|---|---|
| **Unit tests** | [Vitest](https://vitest.dev) | Plain functions with no browser, such as manifest loading, plus components rendered to HTML | `ui/src/**/*.test.ts(x)` |
| **Browser tests** ("end-to-end") | [Playwright](https://playwright.dev) | The real app in a real browser: clicking, typing, uploading, shortcuts | `ui/e2e/*.spec.ts` |

## First-time setup

```sh
cd ui
npm install
npx playwright install chromium   # one-time download of the test browser (~100 MB)
```

## Running them

| Command | What it does |
|---|---|
| `npm test` | Unit tests (under a second) |
| `npm run test:e2e` | Browser tests. Starts the dev server on port 5173, or reuses one already running |
| `npm run test:all` | Both |
| `npx playwright test --project=e2e --ui` | Browser tests in Playwright's visual runner, where you can watch each step |
| `npx playwright test --project=e2e -g "Esc stops"` | Only tests whose name matches |
| `npx playwright show-trace test-results/<test>/trace.zip` | Step through a failed test (a trace is kept for every failure) |
| `npm run docs:screenshots` | Regenerates the images in `docs/ui/img/` (not a test; run it after UI changes) |

Every browser test also fails if the page logs an error to the console.

## Test cases

### R1: app shell (`e2e/r1-shell.spec.ts`)

| Test | Checks |
|---|---|
| First screen | Headline, drop card listing `.step .stp`, three suggestion chips |
| Suggestion | Clicking a chip fills and focuses the message box, but doesn't send |
| Oversized file | A file over 50 MB is rejected: `big.stp: larger than 50 MB` |
| Rejected files | One notice lists every rejected file and why: wrong type, not a real STEP file, empty file. Only `good.stp` is attached |
| Notice position | The notice sits above the message box, never over attached files |
| Byte-order mark | A STEP file starting with a BOM and spaces is still accepted |
| Remove chip | The × on a file chip removes it |
| Paste | Pasting a file into the message box attaches it |
| Send | Your message and file appear, typing dots and Stop show, the box clears, then the placeholder reply arrives |
| Esc stops | Esc while thinking cancels the reply, and no reply arrives later |
| Shift+Enter | Adds a new line instead of sending |
| Esc clears | Esc in the message box clears its text and files |
| Shortcuts | ⌘K (Ctrl+K on Windows/Linux) starts a new chat; ⌘/ hides and shows the sidebar |
| No plugins | With every plugin off, the drop card is disabled and files are refused |

### R1: unit tests

| File | Test | Checks |
|---|---|---|
| `src/plugins/validate-file.test.ts` | Real STEP | `part.stp` and `PART.STEP` with the `ISO-10303-21` header pass |
| | Wrong type | `notes.txt` → "only .step, .stp files are supported" |
| | No plugins | With GD&T off, every file → "enable a plugin to attach files" |
| | Empty | A 0-byte file → "the file is empty" |
| | Not STEP | A `.step` without the header → "doesn't look like a valid .step file" |
| | Byte-order mark | A BOM and spaces before the header are ignored |
| | 50 MB | One byte over the limit is rejected, exactly 50 MB passes (no 50 MB file is created) |
| | Plugin limit | A plugin's own `maxBytes` wins over the default |
| | Extensions | `Part.Rev-C.STEP` → `.step`; no dot → none; accepted list follows the toggles |
| `src/shortcuts.test.ts` | Mac | ⌘K new chat (also with Caps Lock), ⌘/ sidebar; Ctrl does nothing |
| | Windows, Linux | Ctrl+K and Ctrl+/; ⌘ does nothing |
| | Esc | Always means stop or clear; plain letters do nothing |
| | Apple detection | Mac and iPad user agents use ⌘; Windows and Linux don't |
| `src/placeholder.test.ts` | Reply text | Names one file, counts several, counts changed settings, says plainly when a sample result is shown |
| `src/format.test.ts` | File sizes | `812 B`, `1.4 KB`, `50 MB`, no trailing `.0` |

### R2: plugin registry (`e2e/r2-plugins.spec.ts`)

| Test | Checks |
|---|---|
| Manifest loads | GD&T appears from `ui/plugins/gdt.json`, no error box, file picker accepts `.step,.stp` |
| Remembered toggle | Switching GD&T off survives a reload (`localStorage`: `["gdt"]`), and so does switching it back on (`[]`) |
| Settings sections | An enabled plugin gets a settings section; with it off the panel says "Enable a plugin to see its settings." |
| Corrupt storage | Unreadable saved choices are ignored and the plugin starts on |

### R2: manifest loading (`src/plugins/registry.test.ts`, unit)

| Test | Checks |
|---|---|
| Real manifest | `ui/plugins/gdt.json` passes `contracts/plugin.schema.json` |
| Second plugin | A second manifest loads with no code changes, in file-name order |
| Broken manifest | Rejected with a readable reason; the others still load |
| Wrong version | `"schema": "plugin/0.0"` is rejected |
| Duplicate id | The second file with the same `id` is rejected |
| Deterministic | Same input, same output, every time |
| Tools | Only enabled plugins' chat tools are listed; a tool call finds its plugin's `run` endpoint |
| Extensions | Upper-case extensions (`.CSV`) are rejected |
| Owner comment | A `"$comment"` field is allowed |

### R3: settings form (`e2e/r3-settings.spec.ts`)

Runs against Carter's `contracts/profile.schema.json`.

| Test | Checks |
|---|---|
| Key settings | Exactly 11 rows show (CMM, datum setup, default hole tolerance, …); advanced ones and the "General size tolerances" card don't |
| Advanced mode | The switch shows all 85 settings and is remembered after a reload |
| Controls | Switch, dropdown (datum setup), number box with its unit (`in`), empty text box for a setting with no default |
| Change | Changing two settings shows "2 changed" and a reset dot, and saves only those two values |
| Reload | Changed settings survive a reload |
| Reset | The dot resets one setting; Reset clears all and saved overrides become `{}` |
| Back to default | Changing a value and changing it back counts as no change |
| Errors | `9` decimal places shows "Must be at most 4"; datum `face 3` shows "Not in the expected format"; fixing it clears the error |
| Half-typed number | Emptying a number that has a default is flagged and not saved; a valid number is saved |
| Optional number | A number with no default shows "—", and emptying it again means "not set", not an error |
| Sent to the plugin | The JSON preview holds exactly the changed values |
| Reply | The placeholder reply says "1 setting changed from the defaults." |
| Plugin off | Its settings disappear but are kept for when it's switched back on |
| Long options | "Callout on A → Control" (Flatness / Straightness / Cylindricity) is a dropdown that doesn't overlap its label; MMC / LMC / RFS stay buttons |
| Not set | A dropdown with no default ("ISO 2768 class") shows "Not set", and choosing it again is no change |
| JSON boxes | An empty JSON setting is blank with a "Not set" placeholder, not `null` |
| Units | No row shows "in/mm"; lengths show `in`, angles `°` |
| Zero tolerance | 0 on clearance holes is fine at MMC; at RFS it says "Must be more than 0", with no "must match" text anywhere |
| Wrong modifier | MMC on a flatness callout says "Must be RFS here" |
| Old saved names | Overrides saved under the stand-in's names (`units`, `rules.…`) are dropped on load; valid ones are kept |

### R3: schema to form (`src/settings/settings.test.ts`, unit)

| Test | Checks |
|---|---|
| Identity fields | `schema`, `id`, `label`, `standard`, `units`, `size_principle` (const or readOnly) aren't shown |
| Counts | 11 key and 74 advanced settings, as Carter's C2 report says |
| Types | Boolean, enum, number, string and JSON fields map to the right controls and levels |
| `$ref` | References resolve, and `title`/`default` next to a `$ref` win |
| Inheritance | Settings inherit `x-level` from their group; with none anywhere they're advanced |
| Visibility | Advanced-only groups are hidden in key mode |
| Fallback | Arrays become a JSON box |
| Labels | `decimal_places` becomes "Decimal places" when there's no title |
| Units | `"in/mm"` shows `in` or `mm` from the profile's `units`; other units pass through |
| Old saved names | Dropped; JSON settings' free-form contents kept; nothing dropped → same object |
| Defaults | Nested defaults are collected and validate against the schema |
| Overrides | Only changed values, nested; back to default means no override; forced datums from `null` and back |
| Merge patch | Defaults + overrides round-trip; `null` removes a key (RFC 7386) |
| Validation | Range, whole-number, exclusive-minimum and pattern errors in plain words, keyed by path |
| Conditional rules | Zero allowed at MMC, refused at RFS; MMC on flatness → "Must be RFS here"; no "else"/"then" messages leak |
| Options | A value outside a list says "Not one of the allowed values", not "Must be <first option>" |
| Schema lookup | GD&T uses `contracts/profile.schema.json`; a missing schema is an error message; no `settings_schema` means no settings |

### R4: callout table (`e2e/r4-callouts.spec.ts`)

| Test | Checks |
|---|---|
| Sample card | Sending a STEP file shows the card with the Sample badge, "8 callouts · 3 datums · mm · 120 faces" and 8 rows; the reply says it isn't from your file |
| No card | A message without a STEP file gets a plain reply and no card |
| Frames | C04's frame has the cells ⌖, Ø0.4Ⓜ, A, B, C; C05 has two stacked frames; C01 says "Plane · datum A" |
| Open a row | Clicking anywhere on a row opens it (rationale, rule, text form); clicking the chevron closes it |
| Keyboard | Enter opens a row, Space closes it |
| Expand all | Opens all 8 rows; Collapse all closes them |
| Warnings | Only C05 has ⚠; "2 warnings" at the bottom; C05's detail shows its warning |
| Copy | The clipboard gets the part name and one line per callout |
| Fits | No sideways scrolling in a normal window |
| Narrow window | At 420 px wide the page doesn't scroll sideways; the table scrolls inside its card |
| New chat | ⌘K clears the result |

### R4: reading and drawing results (`src/renderers/result.test.ts`, `src/renderers/CalloutTable.test.tsx`, unit)

| Test | Checks |
|---|---|
| Fixture | The stand-in CTC 1 result is read: 8 callouts |
| Versions | Any `gdt-result/0.x` is accepted and unknown fields are ignored; `1.0` is refused in plain words |
| Broken results | The bad callout is named: "Callout C04 has a frame with no tolerance value."; non-objects and missing `callouts` are refused |
| README example | C04 becomes exactly `4× Ø25 ±0.2 \|⌖\|Ø0.4Ⓜ\|A\|B\|C\|` |
| Text round trip | Every callout's text form, rebuilt from its parts, equals the fixture's `text` |
| Sizes | `Ø25 ±0.2`, `Ø8.5 +0.1/0`, `Ø60 0/−0.05`, `50`, `R5 ±0.1` |
| Zones | Ⓜ, Ⓛ, nothing for RFS, no Ø for width zones, Ⓟ12 for projected |
| Symbols | All 14 ASME characteristics have their own one-character symbol; unknown ones show as words |
| Numbers | Floating-point noise trimmed (`0.1 + 0.2` → `0.3`) |
| Features | "4 holes", "6 tapped holes", "Plane"; unknown features → "2 features" |
| Datums | Collected across composite frames without repeats; datum features know their letter |
| Warnings | Linked to a callout from an object or a leading id; ids that aren't callouts aren't linked |
| Overrides | Counted as leaf values (2 in the sample) |
| Copy text | First line is the part and units, one line per callout, notes last |
| Markup | 8 collapsed rows, 9 frames with readable labels, facts, badge, notes, warnings, profile, one ⚠ |
| Error | A bad result renders a readable alert, not a crash |
| Empty | No callouts → "No callouts." and no Expand all |
| Registry | GD&T gets the callout table; only `part-viewer-3d` (R6) is still missing; an unknown renderer or plugin shows the raw JSON |
| Carter's names | `profile_surface` → ⌓ and `profile_line` → ⌒, as in `contracts/profile.schema.json` |

## Writing a new test

- **Browser test:** add a `test(...)` to the matching `e2e/r<N>-*.spec.ts`, or a
  new file for a new task. Shared helpers (`stepFile()`, `pasteFile()`,
  `trackErrors()`) are in `e2e/helpers.ts`.
- **Unit test:** put `<name>.test.ts` next to the code it tests in `src/`. For a
  component, use `<name>.test.tsx` and `renderToStaticMarkup` (see
  `src/renderers/CalloutTable.test.tsx`); clicks belong in a browser test.
- Find elements by what a user sees (`getByRole('button', { name: 'Send' })`)
  where possible, rather than by CSS class.
