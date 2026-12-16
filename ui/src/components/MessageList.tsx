import { useEffect, useRef } from 'react'
import type { Message, PluginManifest } from '../types'
import { FileChip } from './FileChip'
import { Sparkle } from './Icons'
import { ResultCard } from './ResultCard'

export function MessageList({
  messages,
  thinking,
  plugins,
}: {
  messages: Message[]
  thinking: boolean
  plugins: PluginManifest[]
}) {
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, thinking])

  return (
    <div className="messages" role="log" aria-live="polite">
      {messages.map((m) => (
        <div key={m.id} className={`msg ${m.role}`}>
          {m.role === 'assistant' && (
            <span className="avatar" aria-hidden><Sparkle width={14} height={14} /></span>
          )}
          <div className={`msg-body${m.result ? ' wide' : ''}`}>
            {m.attachments.length > 0 && (
              <div className="msg-files">
                {m.attachments.map((a) => <FileChip key={a.id} attachment={a} />)}
              </div>
            )}
            {m.text && <div className="bubble">{m.text}</div>}
            {m.result && <ResultCard result={m.result} plugins={plugins} />}
          </div>
        </div>
      ))}
      {thinking && (
        <div className="msg assistant">
          <span className="avatar" aria-hidden><Sparkle width={14} height={14} /></span>
          <div className="bubble typing" aria-label="Assistant is thinking">
            <span /><span /><span />
          </div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  )
}
