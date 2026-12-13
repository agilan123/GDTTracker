import { useLayoutEffect, useRef } from 'react'
import type { ClipboardEvent, KeyboardEvent, RefObject } from 'react'
import type { Attachment } from '../types'
import { FileChip } from './FileChip'
import { ArrowUp, Paperclip, Stop } from './Icons'

interface Props {
  inputRef: RefObject<HTMLTextAreaElement | null>
  text: string
  onText: (t: string) => void
  attachments: Attachment[]
  onRemoveAttachment: (id: string) => void
  onPickFiles: (files: FileList | File[]) => void
  onSend: () => void
  onStop: () => void
  busy: boolean
  accept: string[]
}

export function Composer({
  inputRef, text, onText, attachments, onRemoveAttachment, onPickFiles, onSend, onStop, busy, accept,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const canSend = !busy && (text.trim().length > 0 || attachments.length > 0)

  // Grow the textarea with its content, up to the CSS max-height.
  useLayoutEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [text, inputRef])

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      if (canSend) onSend()
    }
  }

  // Pasting a file (e.g. ⌘C in Finder, ⌘V here) attaches it.
  function onPaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const files = [...e.clipboardData.files]
    if (files.length) {
      e.preventDefault()
      onPickFiles(files)
    }
  }

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSend) onSend()
      }}
    >
      {attachments.length > 0 && (
        <div className="composer-files">
          {attachments.map((a) => (
            <FileChip key={a.id} attachment={a} onRemove={() => onRemoveAttachment(a.id)} />
          ))}
        </div>
      )}
      <div className="composer-row">
        <button
          type="button"
          className="icon-btn"
          onClick={() => fileRef.current?.click()}
          title={accept.length ? `Attach ${accept.join(', ')}` : 'Enable a plugin to attach files'}
          aria-label="Attach file"
        >
          <Paperclip />
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          accept={accept.join(',')}
          onChange={(e) => {
            if (e.target.files?.length) onPickFiles(e.target.files)
            e.target.value = ''
          }}
        />
        <textarea
          ref={inputRef}
          className="composer-input"
          rows={1}
          placeholder="Ask anything, or drop a part file"
          value={text}
          onChange={(e) => onText(e.target.value)}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          autoFocus
        />
        {busy ? (
          <button type="button" className="send-btn stop" onClick={onStop} aria-label="Stop">
            <Stop width={12} height={12} />
          </button>
        ) : (
          <button type="submit" className="send-btn" disabled={!canSend} aria-label="Send">
            <ArrowUp width={16} height={16} />
          </button>
        )}
      </div>
    </form>
  )
}
