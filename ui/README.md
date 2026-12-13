# GDTTracker UI

The chat app and plugin host (Rahul's area, tasks R1–R6 in the root README).
Vite + React + TypeScript, no UI libraries.

```sh
cd ui
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into ui/dist
npm run lint
```

Needs Node 20 or newer (`brew install node`).

## Layout

```
src/
  App.tsx                 state: messages, pending files, enabled plugins, drag-and-drop
  types.ts                PluginInfo, Attachment, Message
  plugins/registry.ts     R1 stub plugin list; R2 replaces it with ui/plugins/*.json
  components/
    SidebarPanel.tsx      brand, new chat, plugin toggles, settings slot (R3)
    Composer.tsx          message box, attach button, file chips, send
    MessageList.tsx       conversation
    EmptyState.tsx        first screen with the drop card
    FileChip.tsx, Toggle.tsx, Icons.tsx
  index.css               all styles; light and dark follow the OS
```

Rule from the root README: nothing GD&T-specific belongs in the host. Plugin
details live in `plugins/registry.ts` only.
