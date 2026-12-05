/**
 * Remembers which plugins the user switched OFF, so a reload keeps their
 * choice. Storing the "off" list (not the "on" list) means a newly added
 * plugin starts enabled.
 */
const KEY = 'gdttracker.disabledPlugins'

export function loadDisabled(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

export function saveDisabled(disabled: Set<string>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...disabled].sort()))
  } catch {
    // Storage can be unavailable (private mode, quota); the choice just won't persist.
  }
}
