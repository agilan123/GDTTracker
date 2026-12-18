# GDTTracker UI guide

What the app looks like and how it behaves, one page per task. The screenshots
come from the real app and are regenerated with `npm run docs:screenshots` in
`ui/`.

![A GD&T result in the chat](img/r4-in-chat.png)

| Page | Task | What it covers |
|---|---|---|
| [**Walkthrough**](WALKTHROUGH.md) | All | Start here: step by step through the app, how each part works and why |
| [R1: app shell](R1-app-shell.md) | R1 | Chat layout, sidebar, attaching files, file checks, thinking state, shortcuts |
| [R2: plugins](R2-plugins.md) | R2 | Plugins as JSON files, the error box, remembered on/off choices |
| [R3: settings](R3-settings.md) | R3 | The settings form generated from a schema, key vs advanced, overrides |
| [R4: callout table](R4-callouts.md) | R4 | GD&T results as a table, feature control frames, rationale, copy |

## Running the app

```sh
cd ui
npm install
npm run dev          # open http://localhost:5173
```

The app works without the engine. Until R5 connects the chat model and Agilan's
engine, every reply is a placeholder. Sending a STEP file also shows a sample
GD&T result, marked **Sample**, so the callout table (R4) can be seen.

## Testing

See [ui/TESTING.md](../../ui/TESTING.md) for every test case and how to run
the tests: `npm test` (unit), `npm run test:e2e` (browser), `npm run test:all`.

Every task has all three: a page here with screenshots, unit tests and browser tests.

| Task | Unit tests | Browser tests |
|---|---|---|
| R1 | `src/format.test.ts`, `src/shortcuts.test.ts`, `src/placeholder.test.ts`, `src/plugins/validate-file.test.ts` | `e2e/r1-shell.spec.ts` |
| R2 | `src/plugins/registry.test.ts` | `e2e/r2-plugins.spec.ts` |
| R3 | `src/settings/settings.test.ts` | `e2e/r3-settings.spec.ts` |
| R4 | `src/renderers/result.test.ts`, `src/renderers/CalloutTable.test.tsx` | `e2e/r4-callouts.spec.ts` |

## Design in one paragraph

Apple-inspired: the system font (SF Pro on a Mac), one blue accent, a frosted
sidebar, iOS-style switches and message bubbles, and light and dark mode that
follow the operating system. Motion is short and stops when the system's
"reduce motion" setting is on. The host has no GD&T code: everything
plugin-specific comes from `ui/plugins/*.json`.
