# R1: App shell

The frame of the app: a chat in the middle, a sidebar on the left, and a
message box at the bottom that takes part files. Merged in #3.

## First screen

| Light | Dark |
|---|---|
| ![First screen, light](img/r1-empty-light.png) | ![First screen, dark](img/r1-empty-dark.png) |

- **Sidebar:** the app name, a **New chat** button (✎), the **Plugins** list
  with an on/off switch for each, and **Settings** for each enabled plugin
  (filled in by R3).
- **Top bar:** the sidebar button and a pill for each enabled plugin.
- **Drop card:** click to browse, or drop a file on it. It lists the file types
  the enabled plugins accept.
- **Suggestion chips** come from the enabled plugins' manifests. Clicking one
  puts the text in the message box so you can edit it before sending.

## A conversation

| Light | Dark |
|---|---|
| ![Conversation, light](img/r1-chat-light.png) | ![Conversation, dark](img/r1-chat-dark.png) |

- Your messages are blue bubbles on the right; attached files show as chips
  above them (file type, name, size).
- Files waiting to be sent sit as chips in the message box. The × removes one.
- The assistant's reply is a placeholder until R5 connects the chat model and
  the engine. When a STEP file was sent, the reply carries a sample GD&T result
  marked **Sample** (see [R4: callout table](R4-callouts.md)).

## While the assistant is thinking

![Thinking state](img/r1-thinking.png)

Typing dots appear and the send button turns into a black **Stop** button. Stop
or Esc cancels the reply.

## Attaching files

There are four ways: the 📎 button, the drop card, dragging anywhere over the
chat, or pasting (⌘C a file in Finder, then ⌘V in the message box).

![Drag-and-drop overlay](img/r1-drop.png)

### File checks

Files are checked in the browser before anything is uploaded. A file is
accepted if at least one enabled plugin accepts it.

| Check | Example message |
|---|---|
| File type matches an enabled plugin | `notes.txt: only .step, .stp files are supported` |
| Not empty | `empty.stp: the file is empty` |
| Not larger than 50 MB (or the plugin's `maxBytes`) | `big.stp: larger than 50 MB` |
| Starts with the plugin's `signature`; every STEP file starts with `ISO-10303-21` | `fake.step: doesn't look like a valid .step file` |

All rejected files are listed in one notice above the message box; the good
ones are still attached.

![Rejected files](img/r1-rejected.png)

### With every plugin off

![No plugin enabled](img/r1-no-plugin.png)

The drop card is disabled and any file is refused with "enable a plugin to
attach files".

## Keyboard shortcuts

Shown under the message box. Windows and Linux use Ctrl instead of ⌘.

| Keys | Action |
|---|---|
| ↵ | Send |
| ⇧↵ | New line |
| ⌘K | New chat |
| ⌘/ | Show or hide the sidebar |
| Esc | Stop the assistant if it's thinking; otherwise clear the message box |
| ⌘V | Paste a file to attach it |

## Important to know

- **Nothing is saved yet.** Reloading clears the conversation; only plugin
  on/off choices are remembered (R2).
- **The file check reads only the first bytes.** A file with a correct STEP
  header but broken contents passes; the engine is the real gate.
- **On narrow screens** (under 760 px) the sidebar floats over the chat.

## Code

| Part | File |
|---|---|
| App state, sending, drag-and-drop | `ui/src/App.tsx` |
| Which key does what (⌘ on a Mac, Ctrl elsewhere) | `ui/src/shortcuts.ts` |
| Placeholder reply text (until R5) | `ui/src/placeholder.ts` |
| Sidebar | `ui/src/components/SidebarPanel.tsx` |
| Message box and file chips | `ui/src/components/Composer.tsx`, `FileChip.tsx` |
| Conversation and typing dots | `ui/src/components/MessageList.tsx` |
| First screen | `ui/src/components/EmptyState.tsx` |
| File checks | `validateFile()` in `ui/src/plugins/registry.ts` |
| Styles (light and dark) | `ui/src/index.css` |
| Tests | Unit: `ui/src/format.test.ts`, `shortcuts.test.ts`, `placeholder.test.ts`, `plugins/validate-file.test.ts`. Browser: `ui/e2e/r1-shell.spec.ts` |
