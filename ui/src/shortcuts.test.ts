import { describe, expect, it } from 'vitest'
import { isMacUserAgent, shortcutFor } from './shortcuts'

const key = (k: string, mods: { meta?: boolean; ctrl?: boolean } = {}) => ({ key: k, metaKey: !!mods.meta, ctrlKey: !!mods.ctrl })

describe('R1 keyboard shortcuts', () => {
  it('uses ⌘ on a Mac', () => {
    expect(shortcutFor(key('k', { meta: true }), true)).toBe('new-chat')
    expect(shortcutFor(key('K', { meta: true }), true)).toBe('new-chat') // Caps Lock or Shift
    expect(shortcutFor(key('/', { meta: true }), true)).toBe('toggle-sidebar')
    expect(shortcutFor(key('k', { ctrl: true }), true)).toBeNull()
  })
  it('uses Ctrl on Windows and Linux', () => {
    expect(shortcutFor(key('k', { ctrl: true }), false)).toBe('new-chat')
    expect(shortcutFor(key('/', { ctrl: true }), false)).toBe('toggle-sidebar')
    expect(shortcutFor(key('k', { meta: true }), false)).toBeNull()
  })
  it('Esc works with or without modifiers; plain letters do nothing', () => {
    expect(shortcutFor(key('Escape'), true)).toBe('escape')
    expect(shortcutFor(key('Escape'), false)).toBe('escape')
    expect(shortcutFor(key('k'), true)).toBeNull()
    expect(shortcutFor(key('/'), false)).toBeNull()
  })
  it('detects Apple devices from the user agent', () => {
    expect(isMacUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5)')).toBe(true)
    expect(isMacUserAgent('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)')).toBe(true)
    expect(isMacUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe(false)
    expect(isMacUserAgent('Mozilla/5.0 (X11; Linux x86_64)')).toBe(false)
  })
})
