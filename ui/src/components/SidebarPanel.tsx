import { settingsSchemaFor } from '../settings/schemas'
import type { JsonObject } from '../settings/values'
import type { ManifestError, PluginManifest } from '../types'
import { Compose, Cube, Logo, Sliders, Warning } from './Icons'
import { SettingsPanel } from './SettingsPanel'
import { Toggle } from './Toggle'

interface Props {
  open: boolean
  plugins: PluginManifest[]
  errors: ManifestError[]
  enabled: Set<string>
  onToggle: (id: string, on: boolean) => void
  onNewChat: () => void
  newChatHint: string
  overrides: Record<string, JsonObject>
  onOverrides: (pluginId: string, overrides: JsonObject) => void
  showAdvanced: boolean
  onShowAdvanced: (on: boolean) => void
}

export function SidebarPanel({
  open, plugins, errors, enabled, onToggle, onNewChat, newChatHint, overrides, onOverrides, showAdvanced, onShowAdvanced,
}: Props) {
  const active = plugins.filter((p) => enabled.has(p.id))
  return (
    <aside className={`sidebar${open ? '' : ' closed'}`} aria-label="Sidebar" aria-hidden={!open}>
      <div className="sidebar-top">
        <div className="brand">
          <span className="brand-mark"><Logo width={16} height={16} /></span>
          GDTTracker
        </div>
        <button type="button" className="icon-btn" onClick={onNewChat} title={`New chat (${newChatHint})`} aria-label="New chat">
          <Compose />
        </button>
      </div>

      <section className="side-section">
        <h2 className="side-label">Plugins</h2>
        {plugins.length === 0 && errors.length === 0 && (
          <p className="side-empty">No plugins installed. Add a manifest to <code>ui/plugins/</code>.</p>
        )}
        <ul className="plugin-list">
          {plugins.map((p) => (
            <li key={p.id} className="plugin-row">
              <span className="plugin-icon"><Cube width={16} height={16} /></span>
              <span className="plugin-text">
                <span className="plugin-name">{p.name}</span>
                <span className="plugin-desc" title={p.description}>{p.description}</span>
              </span>
              <Toggle checked={enabled.has(p.id)} onChange={(on) => onToggle(p.id, on)} label={`Enable ${p.name}`} />
            </li>
          ))}
        </ul>
        {errors.length > 0 && (
          <details className="plugin-errors">
            <summary>
              <Warning width={14} height={14} />
              {errors.length === 1 ? '1 plugin couldn’t load' : `${errors.length} plugins couldn’t load`}
            </summary>
            <ul>
              {errors.map((e) => (
                <li key={e.source}>
                  <code>{e.source}</code>
                  <span>{e.message}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {/* One settings form per enabled plugin, generated from its settings_schema (R3). */}
      <section className="side-section">
        <div className="side-label-row">
          <h2 className="side-label">Settings</h2>
          {active.length > 0 && (
            <label className="advanced-switch">
              Advanced
              <Toggle checked={showAdvanced} onChange={onShowAdvanced} label="Show advanced settings" />
            </label>
          )}
        </div>
        {active.length === 0 && (
          <div className="settings-slot">
            <Sliders />
            <p>Enable a plugin to see its settings.</p>
          </div>
        )}
        {active.map((p) => {
          const found = settingsSchemaFor(p)
          if (!found) {
            return (
              <div key={p.id} className="settings-slot">
                <Sliders />
                <p><strong>{p.name}</strong><br />This plugin has no settings.</p>
              </div>
            )
          }
          if ('error' in found) {
            return (
              <div key={p.id} className="settings-slot error">
                <Warning />
                <p><strong>{p.name}</strong><br />{found.error}</p>
              </div>
            )
          }
          return (
            <SettingsPanel
              key={p.id}
              pluginName={p.name}
              schema={found.schema}
              overrides={overrides[p.id] ?? {}}
              onChange={(o) => onOverrides(p.id, o)}
              showAdvanced={showAdvanced}
            />
          )
        })}
      </section>
    </aside>
  )
}
