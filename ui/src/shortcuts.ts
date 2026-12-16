/** What a key press means to the app. Kept free of React so it can be unit tested. */
export type ShortcutAction = 'new-chat' | 'toggle-sidebar' | 'escape' | null

export interface KeyLike {
  key: string
  metaKey: boolean
  ctrlKey: boolean
}

/** ⌘K new chat, ⌘/ sidebar, Esc stop or clear. On Windows and Linux, Ctrl replaces ⌘. */
export function shortcutFor(e: KeyLike, isMac: boolean): ShortcutAction {
  const mod = isMac ? e.metaKey : e.ctrlKey
  if (mod && e.key.toLowerCase() === 'k') return 'new-chat'
  if (mod && e.key === '/') return 'toggle-sidebar'
  if (e.key === 'Escape') return 'escape'
  return null
}

export const isMacUserAgent = (ua: string) => /Mac|iPhone|iPad/.test(ua)
