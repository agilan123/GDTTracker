import { Cube } from './Icons'

interface Props {
  accept: string[]
  suggestions: string[]
  onPick: () => void
  onSuggest: (text: string) => void
}

export function EmptyState({ accept, suggestions, onPick, onSuggest }: Props) {
  return (
    <div className="empty">
      <h1 className="empty-title">What are we building today?</h1>
      <p className="empty-sub">Drop a file, ask a question, and let your plugins do the rest.</p>
      <button type="button" className="drop-card" onClick={onPick} disabled={!accept.length}>
        <span className="drop-icon"><Cube width={22} height={22} /></span>
        <span className="drop-text">
          <strong>{accept.length ? 'Drop a part file here' : 'No plugin enabled'}</strong>
          <span>{accept.length ? `or click to browse · ${accept.join(' ')}` : 'Turn on a plugin in the sidebar to attach files'}</span>
        </span>
      </button>
      {suggestions.length > 0 && (
        <div className="suggestions">
          {suggestions.map((s) => (
            <button key={s} type="button" className="suggestion" onClick={() => onSuggest(s)}>
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
