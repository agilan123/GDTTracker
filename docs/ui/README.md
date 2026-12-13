# GDTTracker UI guide

What the app looks like and how it behaves, one page per task. The screenshots
come from the real app and are regenerated with `npm run docs:screenshots` in
`ui/`.

![The app's first screen](img/r3-key-light.png)

| Page | Task | What it covers |
|---|---|---|
| [R1: app shell](R1-app-shell.md) | R1 | Chat layout, sidebar, attaching files, file checks, thinking state, shortcuts |
| [R2: plugins](R2-plugins.md) | R2 | Plugins as JSON files, the error box, remembered on/off choices |
| [R3: settings](R3-settings.md) | R3 | The settings form generated from a schema, key vs advanced, overrides |

## Running the app

```sh
cd ui
npm install
npm run dev          # open http://localhost:5173
```

The app works without the engine. Until R5 connects the chat model and Agilan's
engine, every reply is a placeholder.

## Testing

See [ui/TESTING.md](../../ui/TESTING.md) for every test case and how to run
the tests: `npm test` (unit), `npm run test:e2e` (browser), `npm run test:all`.

## Design in one paragraph

Apple-inspired: the system font (SF Pro on a Mac), one blue accent, a frosted
sidebar, iOS-style switches and message bubbles, and light and dark mode that
follow the operating system. Motion is short and stops when the system's
"reduce motion" setting is on. The host has no GD&T code: everything
plugin-specific comes from `ui/plugins/*.json`.
