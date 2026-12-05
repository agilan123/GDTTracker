import type { Attachment } from '../types'
import { extensionOf } from '../plugins/registry'
import { formatBytes } from '../format'
import { Close } from './Icons'

interface Props {
  attachment: Attachment
  onRemove?: () => void
}

export function FileChip({ attachment, onRemove }: Props) {
  const ext = extensionOf(attachment.name).slice(1).toUpperCase() || 'FILE'
  return (
    <div className="file-chip">
      <span className="file-ext">{ext}</span>
      <span className="file-meta">
        <span className="file-name" title={attachment.name}>{attachment.name}</span>
        <span className="file-size">{formatBytes(attachment.size)}</span>
      </span>
      {onRemove && (
        <button type="button" className="chip-x" onClick={onRemove} aria-label={`Remove ${attachment.name}`}>
          <Close width={12} height={12} />
        </button>
      )}
    </div>
  )
}
