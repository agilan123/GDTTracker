import type { PluginInfo } from '../types'
import { Compose, Cube, Logo, Sliders } from './Icons'
import { Toggle } from './Toggle'

interface Props {
  open: boolean
  plugins: PluginInfo[]
  enabled: Set<string>
  onToggle: (id: string, on: boolean) => void
  onNewChat: () => void
  newChatHint: string
}

export function SidebarPanel({ open, plugins, enabled, onToggle, onNewChat, newChatHint }: Props) {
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
        <ul className="plugin-list">
          {plugins.map((p) => (
            <li key={p.id} className="plugin-row">
              <span className="plugin-icon"><Cube width={16} height={16} /></span>
              <span className="plugin-text">
                <span className="plugin-name">{p.name}</span>
                <span className="plugin-desc">{p.description}</span>
              </span>
              <Toggle checked={enabled.has(p.id)} onChange={(on) => onToggle(p.id, on)} label={`Enable ${p.name}`} />
            </li>
          ))}
        </ul>
      </section>

      {/* R3 fills this with the settings form generated from the profile schema. */}
      <section className="side-section">
        <h2 className="side-label">Settings</h2>
        <div className="settings-slot">
          <Sliders />
          <p>
            {active.length
              ? `Settings for ${active.map((p) => p.name).join(', ')} will appear here.`
              : 'Enable a plugin to see its settings.'}
          </p>
        </div>
      </section>
    </aside>
  )
}
