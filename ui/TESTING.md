# Testing the UI

There are two kinds of tests:

| Kind | Tool | What it checks | Where |
|---|---|---|---|
| **Unit tests** | [Vitest](https://vitest.dev) | Plain functions with no browser, such as manifest loading | `ui/src/**/*.test.ts` |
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

| Test | Checks |
|---|---|
| Key settings | Key settings show (units, CMM, decimal places); advanced ones and the Title block card don't |
| Advanced mode | The switch shows every setting and is remembered after a reload |
| Controls | Switch, segmented control, number box with unit (`in`) and text box show the schema defaults |
| Change | Changing two settings shows "2 changed" and a reset dot, and saves only those two values |
| Reload | Changed settings survive a reload |
| Reset | The dot resets one setting; Reset clears all and saved overrides become `{}` |
| Back to default | Changing a value and changing it back counts as no change |
| Errors | `9` decimal places shows "Must be at most 4"; datum `face 3` shows "Not in the expected format"; fixing it clears the error |
| Half-typed number | An empty number box is flagged and not saved; a valid number is saved |
| Sent to the plugin | The JSON preview holds exactly the changed values |
| Reply | The placeholder reply says "1 setting changed from the defaults." |
| Plugin off | Its settings disappear but are kept for when it's switched back on |

### R3: schema to form (`src/settings/settings.test.ts`, unit)

| Test | Checks |
|---|---|
| Identity fields | `schema`, `id`, `label` (const or readOnly) aren't shown |
| Types | Enum, boolean, number, string and nested string fields map to the right controls and levels |
| `$ref` | References resolve, and `title`/`default` next to a `$ref` win |
| Inheritance | Settings inherit `x-level` from their group; with none anywhere they're advanced |
| Visibility | Advanced-only groups are hidden in key mode |
| Fallback | Arrays become a JSON box |
| Labels | `decimal_places` becomes "Decimal places" when there's no title |
| Defaults | Nested defaults are collected and validate against the schema |
| Overrides | Only changed values, nested; back to default means no override; forced datums from `null` and back |
| Merge patch | Defaults + overrides round-trip; `null` removes a key (RFC 7386) |
| Validation | Range, whole-number, exclusive-minimum and pattern errors in plain words, keyed by path |
| Schema lookup | The GD&T manifest finds its schema; a missing one is an error message; no `settings_schema` means no settings |

## Writing a new test

- **Browser test:** add a `test(...)` to the matching `e2e/r<N>-*.spec.ts`, or a
  new file for a new task. Shared helpers (`stepFile()`, `pasteFile()`,
  `trackErrors()`) are in `e2e/helpers.ts`.
- **Unit test:** put `<name>.test.ts` next to the code it tests in `src/`.
- Find elements by what a user sees (`getByRole('button', { name: 'Send' })`)
  where possible, rather than by CSS class.
