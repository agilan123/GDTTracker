# GDTTracker UI

The chat app and plugin host (Rahul's area, tasks R1–R6 in the root README).
Vite + React + TypeScript, no UI libraries.

```sh
cd ui
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into ui/dist
npm run lint
npm test         # unit tests (Vitest)
npm run test:e2e # browser tests (Playwright); first run: npx playwright install chromium
```

Test cases and more commands: [TESTING.md](TESTING.md). What the UI looks
like, with screenshots: [docs/ui/](../docs/ui/README.md).

Needs Node 20 or newer (`brew install node`).

## Layout

```
e2e/                      browser tests (Playwright) and the docs screenshot script
plugins/                  one manifest per plugin (*.json), checked against
                          contracts/plugin.schema.json
src/
  App.tsx                 state: messages, pending files, enabled plugins, drag-and-drop
  types.ts                PluginManifest, Attachment, Message
  plugins/discover.ts     bundles ui/plugins/*.json
  plugins/registry.ts     validates manifests; file checks; tools for the chat model
  plugins/persist.ts      remembers which plugins are switched off
  renderers/index.ts      result renderers by name (R4, R6)
  components/
    SidebarPanel.tsx      brand, new chat, plugin toggles, settings slot (R3)
    Composer.tsx          message box, attach button, file chips, send
    MessageList.tsx       conversation
    EmptyState.tsx        first screen with the drop card
    FileChip.tsx, Toggle.tsx, Icons.tsx
  index.css               all styles; light and dark follow the OS
```

Rule from the root README: nothing GD&T-specific belongs in the host. Plugin
details live only in `ui/plugins/*.json`. To add a plugin, add a manifest there.
