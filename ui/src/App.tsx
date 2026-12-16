import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { Composer } from './components/Composer'
import { EmptyState } from './components/EmptyState'
import { Sidebar as SidebarIcon } from './components/Icons'
import { MessageList } from './components/MessageList'
import { SidebarPanel } from './components/SidebarPanel'
import { PLUGINS, PLUGIN_ERRORS } from './plugins/discover'
import { loadDisabled, loadOverrides, loadShowAdvanced, saveDisabled, saveOverrides, saveShowAdvanced } from './plugins/persist'
import { acceptedExtensions, enabledPlugins, extensionOf, validateFile } from './plugins/registry'
import { placeholderReply } from './placeholder'
import { rendererFor } from './renderers'
import { SAMPLE_RESULTS } from './renderers/samples'
import { isMacUserAgent, shortcutFor } from './shortcuts'
import { changedPaths } from './settings/values'
import type { JsonObject } from './settings/values'
import type { Attachment, Message, PluginResult } from './types'

let seq = 0
const uid = (prefix: string) => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`

const IS_MAC = isMacUserAgent(navigator.userAgent)
const MOD = IS_MAC ? '⌘' : 'Ctrl+'
/** How long the R1 placeholder "thinks" before replying. R5 replaces this. */
const PLACEHOLDER_DELAY_MS = 900

export default function App() {
  const plugins = PLUGINS
  const [enabled, setEnabled] = useState<Set<string>>(() => {
    const disabled = loadDisabled()
    return new Set(plugins.filter((p) => !disabled.has(p.id)).map((p) => p.id))
  })
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 760)
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [pending, setPending] = useState<Attachment[]>([])
  const [thinking, setThinking] = useState(false)
  const [overrides, setOverrides] = useState<Record<string, JsonObject>>(() => loadOverrides() as Record<string, JsonObject>)
  const [showAdvanced, setShowAdvanced] = useState(loadShowAdvanced)
  const [toast, setToast] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const dragDepth = useRef(0)
  const browseRef = useRef<HTMLInputElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const replyTimer = useRef<number | undefined>(undefined)

  const accept = useMemo(() => acceptedExtensions(plugins, enabled), [plugins, enabled])
  const suggestions = useMemo(
    () => enabledPlugins(plugins, enabled).flatMap((p) => p.suggestions ?? []),
    [plugins, enabled],
  )

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3600)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => () => clearTimeout(replyTimer.current), [])

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = [...files]
      const results = await Promise.all(list.map((f) => validateFile(f, plugins, enabled)))
      const ok = list.filter((_, i) => results[i] === null)
      const problems = list
        .map((f, i) => (results[i] ? `${f.name}: ${results[i]}` : null))
        .filter((s): s is string => s !== null)
      if (problems.length) setToast(problems.join(' · '))
      if (ok.length) {
        setPending((prev) => [
          ...prev,
          ...ok.map((file) => ({ id: uid('f'), file, name: file.name, size: file.size })),
        ])
      }
      inputRef.current?.focus()
    },
    [plugins, enabled],
  )

  function send() {
    const body = text.trim()
    if (thinking || (!body && !pending.length)) return
    const sent = pending
    // R5 sends these overrides with each run; for now the reply just counts them.
    const changeCount = enabledPlugins(plugins, enabled).reduce(
      (n, p) => n + changedPaths(overrides[p.id] ?? {}).length,
      0,
    )
    const user: Message = { id: uid('m'), role: 'user', text: body, attachments: sent, createdAt: Date.now() }
    setMessages((prev) => [...prev, user])
    setText('')
    setPending([])
    setThinking(true)

    // Until R5 calls the engine, a STEP file gets a clearly labelled sample
    // result, so the callout table (R4) can be seen in place.
    const sampleFor = enabledPlugins(plugins, enabled).find(
      (p) => SAMPLE_RESULTS[p.id] && rendererFor(p) && sent.some((a) => p.accepts.includes(extensionOf(a.name))),
    )
    const result: PluginResult | undefined = sampleFor
      ? { pluginId: sampleFor.id, data: SAMPLE_RESULTS[sampleFor.id], sample: true }
      : undefined

    // R1 placeholder reply. R5 replaces this with the chat model and plugin tools.
    replyTimer.current = window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: uid('m'),
          role: 'assistant',
          text: placeholderReply(sent.map((a) => a.name), changeCount, !!result),
          attachments: [],
          createdAt: Date.now(),
          result,
        },
      ])
      setThinking(false)
    }, PLACEHOLDER_DELAY_MS)
  }

  const stop = useCallback(() => {
    clearTimeout(replyTimer.current)
    setThinking(false)
    inputRef.current?.focus()
  }, [])

  const newChat = useCallback(() => {
    clearTimeout(replyTimer.current)
    setThinking(false)
    setMessages([])
    setText('')
    setPending([])
    inputRef.current?.focus()
  }, [])

  function toggle(id: string, on: boolean) {
    // Remember only this plugin's choice; others (including ones not installed
    // right now) keep theirs.
    const disabled = loadDisabled()
    if (on) disabled.delete(id)
    else disabled.add(id)
    saveDisabled(disabled)
    setEnabled((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function changeOverrides(pluginId: string, o: JsonObject) {
    const next = { ...overrides }
    if (Object.keys(o).length) next[pluginId] = o
    else delete next[pluginId]
    setOverrides(next)
    saveOverrides(next)
  }

  function changeShowAdvanced(on: boolean) {
    setShowAdvanced(on)
    saveShowAdvanced(on)
  }

  function suggest(s: string) {
    setText(s)
    inputRef.current?.focus()
  }

  // Keyboard shortcuts: ⌘K new chat, ⌘/ sidebar, Esc stop or clear the composer.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const action = shortcutFor(e, IS_MAC)
      if (action === 'new-chat') {
        e.preventDefault()
        newChat()
      } else if (action === 'toggle-sidebar') {
        e.preventDefault()
        setSidebarOpen((o) => !o)
      } else if (action === 'escape') {
        if (thinking) stop()
        else if (document.activeElement === inputRef.current) {
          setText('')
          setPending([])
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [thinking, stop, newChat])

  // Drag-and-drop anywhere over the chat. A depth counter avoids flicker when
  // the pointer crosses child elements.
  const isFileDrag = (e: DragEvent) => e.dataTransfer.types.includes('Files')
  const dragHandlers = {
    onDragEnter: (e: DragEvent) => {
      if (!isFileDrag(e)) return
      e.preventDefault()
      dragDepth.current++
      setDragging(true)
    },
    onDragOver: (e: DragEvent) => {
      if (isFileDrag(e)) e.preventDefault()
    },
    onDragLeave: (e: DragEvent) => {
      if (!isFileDrag(e)) return
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (dragDepth.current === 0) setDragging(false)
    },
    onDrop: (e: DragEvent) => {
      if (!isFileDrag(e)) return
      e.preventDefault()
      dragDepth.current = 0
      setDragging(false)
      void addFiles(e.dataTransfer.files)
    },
  }

  return (
    <div className="app">
      <SidebarPanel
        open={sidebarOpen}
        plugins={plugins}
        errors={PLUGIN_ERRORS}
        enabled={enabled}
        overrides={overrides}
        onOverrides={changeOverrides}
        showAdvanced={showAdvanced}
        onShowAdvanced={changeShowAdvanced}
        onToggle={toggle}
        onNewChat={newChat}
        newChatHint={`${MOD}K`}
      />

      <main className="main" {...dragHandlers}>
        <header className="topbar">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSidebarOpen((o) => !o)}
            title={`${sidebarOpen ? 'Hide' : 'Show'} sidebar (${MOD}/)`}
            aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            aria-expanded={sidebarOpen}
          >
            <SidebarIcon />
          </button>
          <div className="active-plugins">
            {enabledPlugins(plugins, enabled).map((p) => (
              <span key={p.id} className="pill">{p.name}</span>
            ))}
          </div>
        </header>

        <div className="scroll">
          {messages.length === 0 ? (
            <EmptyState
              accept={accept}
              suggestions={suggestions}
              onPick={() => browseRef.current?.click()}
              onSuggest={suggest}
            />
          ) : (
            <MessageList messages={messages} thinking={thinking} plugins={plugins} />
          )}
        </div>

        <div className="composer-dock">
          {toast && <div className="toast" role="status">{toast}</div>}
          <Composer
            inputRef={inputRef}
            text={text}
            onText={setText}
            attachments={pending}
            onRemoveAttachment={(id) => setPending((p) => p.filter((a) => a.id !== id))}
            onPickFiles={(f) => void addFiles(f)}
            onSend={send}
            onStop={stop}
            busy={thinking}
            accept={accept}
          />
          <p className="hint">
            <kbd>↵</kbd> send <span>·</span> <kbd>⇧↵</kbd> new line <span>·</span> <kbd>{MOD}K</kbd> new chat{' '}
            <span>·</span> <kbd>{MOD}/</kbd> sidebar <span>·</span> <kbd>esc</kbd> {thinking ? 'stop' : 'clear'}
          </p>
        </div>

        <input
          ref={browseRef}
          type="file"
          multiple
          hidden
          accept={accept.join(',')}
          onChange={(e) => {
            if (e.target.files?.length) void addFiles(e.target.files)
            e.target.value = ''
          }}
        />

        {dragging && (
          <div className="drop-overlay" aria-hidden>
            <div className="drop-overlay-card">
              {accept.length ? `Drop to attach ${accept.join(' ')}` : 'Enable a plugin to attach files'}
            </div>
          </div>
        )}

      </main>
    </div>
  )
}
