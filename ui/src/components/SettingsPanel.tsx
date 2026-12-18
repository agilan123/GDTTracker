import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Field } from '../settings/fields'
import { buildFields, displayUnit, pruneOverrides, visibleAt } from '../settings/fields'
import type { Schema } from '../settings/fields'
import { validateValues } from '../settings/validate'
import type { Json, JsonObject } from '../settings/values'
import { changedPaths, defaultsOf, diff, getAt, mergePatch, setAt } from '../settings/values'
import { Toggle } from './Toggle'

interface Props {
  pluginName: string
  schema: Schema
  /** Only the values the user changed (a JSON Merge Patch). */
  overrides: JsonObject
  onChange: (overrides: JsonObject) => void
  showAdvanced: boolean
}

/**
 * A settings form generated from a JSON Schema. Key settings show by default,
 * everything in advanced mode. It reports only changed values as overrides.
 */
export function SettingsPanel({ pluginName, schema, overrides: saved, onChange, showAdvanced }: Props) {
  const fields = useMemo(() => buildFields(schema), [schema])
  // Drop saved values the schema no longer has (e.g. old names after a schema change).
  const overrides = useMemo(() => pruneOverrides(saved, fields) as JsonObject, [saved, fields])
  useEffect(() => {
    if (overrides !== saved) onChange(overrides)
  }, [overrides, saved, onChange])
  const defaults = useMemo(() => defaultsOf(schema), [schema])
  const values = useMemo(() => mergePatch(defaults, overrides) as JsonObject, [defaults, overrides])
  const errors = useMemo(() => validateValues(schema, values), [schema, values])
  const changed = useMemo(() => new Set(changedPaths(overrides)), [overrides])

  const set = (path: string[], v: Json | undefined) => onChange(diff(defaults, setAt(values, path, v)))
  const reset = (path: string[]) => set(path, getAt(defaults, path))

  // Leaves at the top level go in a "General" card; each group gets its own card.
  const top = fields.filter((f) => f.kind !== 'group' && visibleAt(f, showAdvanced))
  const groups = fields.filter((f) => f.kind === 'group' && visibleAt(f, showAdvanced))
  const units = values.units
  const ctx = { values, defaults, errors, changed, showAdvanced, set, reset, units }

  return (
    <div className="settings" aria-label={`${pluginName} settings`}>
      <div className="settings-head">
        <span className="settings-title">{pluginName}</span>
        {changed.size > 0 && (
          <>
            <span className="settings-count">{changed.size} changed</span>
            <button type="button" className="link-btn" onClick={() => onChange({})}>
              Reset
            </button>
          </>
        )}
      </div>

      {top.length > 0 && (
        <Card title="General">
          {top.map((f) => <Row key={f.path.join('.')} field={f} {...ctx} />)}
        </Card>
      )}
      {groups.map((g) => (
        <Card key={g.path.join('.')} title={g.title}>
          <GroupBody field={g} {...ctx} />
        </Card>
      ))}

      {showAdvanced && (
        <details className="settings-json">
          <summary>Sent to the plugin</summary>
          <pre>{JSON.stringify(overrides, null, 2)}</pre>
        </details>
      )}
    </div>
  )
}

interface Ctx {
  values: JsonObject
  defaults: JsonObject
  errors: Record<string, string>
  changed: Set<string>
  showAdvanced: boolean
  set: (path: string[], v: Json | undefined) => void
  reset: (path: string[]) => void
  /** The profile's `units` value, for "in/mm" units. */
  units: Json | undefined
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="set-card">
      <h3 className="set-card-title">{title}</h3>
      <div className="set-card-body">{children}</div>
    </section>
  )
}

/** A group's visible fields; nested groups get a small sub-heading. */
function GroupBody({ field, ...ctx }: { field: Field } & Ctx) {
  // A sub-heading that repeats the card title or the only row's label adds nothing.
  const redundant = (c: Extract<Field, { kind: 'group' }>) =>
    c.title === field.title || (c.children.length === 1 && c.children[0].title === c.title)
  if (field.kind !== 'group') return null
  return (
    <>
      {field.children
        .filter((c) => visibleAt(c, ctx.showAdvanced))
        .map((c) =>
          c.kind === 'group' ? (
            <div key={c.path.join('.')} className="set-sub">
              {!redundant(c) && (
                <div className="set-sub-title">{c.title}</div>
              )}
              <GroupBody field={c} {...ctx} />
            </div>
          ) : (
            <Row key={c.path.join('.')} field={c} {...ctx} />
          ),
        )}
    </>
  )
}

function Row({ field, values, defaults, errors, changed, set, reset, units }: { field: Field } & Ctx) {
  const id = `set-${field.path.join('-')}`
  const key = field.path.join('.')
  const value = getAt(values, field.path)
  const isChanged = changed.has(key)
  const error = errors[key]

  return (
    <div className={`set-row${error ? ' invalid' : ''}`} data-path={key}>
      <div className="set-row-main">
        <label className="set-label" htmlFor={id} title={field.description}>
          {isChanged && (
            <button
              type="button"
              className="changed-dot"
              onClick={() => reset(field.path)}
              title="Changed. Click to reset to the default"
              aria-label={`Reset ${field.title}`}
            />
          )}
          {field.title}
        </label>
        <Control
          id={id}
          field={field}
          value={value}
          fallback={getAt(defaults, field.path)}
          unit={field.kind === 'number' ? displayUnit(field.unit, units) : undefined}
          onSet={(v) => set(field.path, v)}
        />
      </div>
      {error && <div className="set-error" role="alert">{error}</div>}
    </div>
  )
}

function Control({
  id,
  field,
  value,
  fallback,
  unit,
  onSet,
}: {
  id: string
  field: Field
  value: Json | undefined
  fallback: Json | undefined
  unit?: string
  onSet: (v: Json | undefined) => void
}) {
  switch (field.kind) {
    case 'boolean':
      return <Toggle checked={value === true} onChange={onSet} label={field.title} id={id} />
    case 'enum': {
      // Buttons only when they fit beside the label: up to 3 options, 18 characters in all.
      const short = field.options.length <= 3 && field.options.reduce((n, o) => n + o.label.length, 0) <= 18
      if (short) {
        return (
          <div className="segmented" role="radiogroup" aria-label={field.title} id={id}>
            {field.options.map((o) => (
              <button
                key={String(o.value)}
                type="button"
                role="radio"
                aria-checked={value === o.value}
                className={value === o.value ? 'on' : ''}
                onClick={() => onSet(o.value)}
              >
                {o.label}
              </button>
            ))}
          </div>
        )
      }
      return (
        <select
          id={id}
          className="set-select"
          value={value === undefined || value === null ? '' : String(value)}
          onChange={(e) => onSet(field.options.find((o) => String(o.value) === e.target.value)?.value)}
        >
          {/* With no default, "Not set" is a real choice; otherwise the first option would look chosen. */}
          {fallback === undefined && <option value="">Not set</option>}
          {field.options.map((o) => (
            <option key={String(o.value)} value={String(o.value)}>{o.label}</option>
          ))}
        </select>
      )
    }
    case 'number':
      return (
        <NumberInput
          id={id}
          field={field}
          unit={unit}
          value={typeof value === 'number' ? value : undefined}
          optional={fallback === undefined}
          onSet={onSet}
        />
      )
    case 'string':
      return (
        <input
          id={id}
          className="set-input"
          type="text"
          spellCheck={false}
          value={typeof value === 'string' ? value : ''}
          placeholder={typeof fallback === 'string' && fallback ? fallback : 'Auto'}
          // An emptied field with no default means "not set".
          onChange={(e) => onSet(e.target.value === '' && fallback === undefined ? undefined : e.target.value)}
        />
      )
    case 'json':
      return <JsonInput id={id} value={value} onSet={onSet} />
    default:
      return null
  }
}

/**
 * Keeps what the user types until it's a number, so "0." or "" don't jump
 * around. An `optional` setting (no default) can be emptied to mean "not set".
 */
function NumberInput({
  id,
  field,
  unit,
  value,
  optional,
  onSet,
}: {
  id: string
  field: Extract<Field, { kind: 'number' }>
  unit?: string
  value: number | undefined
  optional: boolean
  onSet: (v: Json | undefined) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  const shown = draft ?? (value === undefined ? '' : String(value))
  const bad = draft !== null && (draft.trim() === '' || !Number.isFinite(Number(draft)))
  return (
    <span className="set-number">
      <input
        id={id}
        className={`set-input num${bad ? ' bad' : ''}`}
        type="text"
        inputMode={field.integer ? 'numeric' : 'decimal'}
        value={shown}
        placeholder={optional ? '—' : undefined}
        aria-invalid={bad || undefined}
        onChange={(e) => {
          const text = e.target.value
          const n = Number(text)
          if (optional && text.trim() === '') {
            setDraft(null)
            onSet(undefined)
          } else if (text.trim() !== '' && Number.isFinite(n)) {
            setDraft(null)
            onSet(n)
          } else {
            setDraft(text)
          }
        }}
        onBlur={() => setDraft(null)}
      />
      {unit && <span className="set-unit">{unit}</span>}
    </span>
  )
}

function JsonInput({ id, value, onSet }: { id: string; value: Json | undefined; onSet: (v: Json | undefined) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  // Not set shows as an empty box, not "null".
  const shown = draft ?? (value === undefined || value === null ? '' : JSON.stringify(value, null, 2))
  return (
    <textarea
      id={id}
      className="set-json"
      spellCheck={false}
      value={shown}
      placeholder="Not set"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft === null) return
        if (draft.trim() === '') {
          onSet(undefined)
          setDraft(null)
          return
        }
        try {
          onSet(JSON.parse(draft) as Json)
          setDraft(null)
        } catch {
          // Keep the draft so the user can fix it.
        }
      }}
    />
  )
}
