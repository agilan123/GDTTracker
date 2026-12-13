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

const OVERRIDES_KEY = 'gdttracker.overrides'
const ADVANCED_KEY = 'gdttracker.showAdvanced'

type Overrides = Record<string, Record<string, unknown>>

/** Each plugin's setting overrides (only the changed values), by plugin id. */
export function loadOverrides(): Overrides {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(OVERRIDES_KEY) ?? '{}')
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
    return Object.fromEntries(
      Object.entries(raw).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v)),
    ) as Overrides
  } catch {
    return {}
  }
}

export function saveOverrides(overrides: Overrides): void {
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(overrides))
  } catch {
    // See saveDisabled.
  }
}

export function loadShowAdvanced(): boolean {
  try {
    return localStorage.getItem(ADVANCED_KEY) === 'true'
  } catch {
    return false
  }
}

export function saveShowAdvanced(on: boolean): void {
  try {
    localStorage.setItem(ADVANCED_KEY, String(on))
  } catch {
    // See saveDisabled.
  }
}
