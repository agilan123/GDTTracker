import { Fragment, useMemo, useState } from 'react'
import { Check, Chevron, Copy, Warning } from '../components/Icons'
import type { RendererProps } from './index'
import {
  calloutText,
  datumList,
  datumOf,
  datumsOf,
  describeFeatures,
  formatSize,
  frameCells,
  humanize,
  overrideCount,
  parseResult,
  resultAsText,
  warningItems,
} from './result'
import type { ResultFrame } from './result'

/** A feature control frame drawn as boxed cells, like on a drawing. */
export function ControlFrame({ frame }: { frame: ResultFrame }) {
  const cells = frameCells(frame)
  return (
    <span className="fcf" role="img" aria-label={`${humanize(frame.characteristic)} ${cells.slice(1).join(' ')}`}>
      {cells.map((c, i) => (
        <span key={i} className={`fcf-cell${i === 0 ? ' sym' : i === 1 ? ' tol' : ' datum'}`}>{c}</span>
      ))}
    </span>
  )
}

/** R4: the callout table for a GD&T engine result (renderer name "callout-table"). */
export function CalloutTable({ result, label }: RendererProps) {
  const parsed = useMemo(() => parseResult(result), [result])
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)

  if ('error' in parsed) {
    return (
      <div className="result-error" role="alert">
        <Warning width={16} height={16} />
        <span>Couldn't show this result. {parsed.error}</span>
      </div>
    )
  }
  const r = parsed.result
  const datums = datumList(r)
  const warnings = warningItems(r)
  const flagged = new Set(warnings.map((w) => w.callout).filter(Boolean))
  const overrides = overrideCount(r)
  const allOpen = r.callouts.length > 0 && r.callouts.every((c) => open.has(c.id))

  function toggle(id: string) {
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(resultAsText(r))
      setCopied('yes')
    } catch {
      setCopied('failed')
    }
    setTimeout(() => setCopied(null), 1800)
  }

  const facts = [
    `${r.callouts.length} ${r.callouts.length === 1 ? 'callout' : 'callouts'}`,
    datums.length ? `${datums.length} ${datums.length === 1 ? 'datum' : 'datums'}` : null,
    r.part.units ?? null,
    r.part.faces != null ? `${r.part.faces} faces` : null,
  ].filter(Boolean)

  return (
    <section className="callouts" aria-label={`GD&T callouts for ${r.part.name}`}>
      <header className="callouts-head">
        <div className="callouts-titles">
          <div className="callouts-title">
            {r.part.name}
            {label && <span className="badge">{label}</span>}
          </div>
          <div className="callouts-facts">{facts.join(' · ')}</div>
        </div>
        <div className="callouts-actions">
          {r.callouts.length > 0 && (
            <button
              type="button"
              className="text-btn"
              onClick={() => setOpen(allOpen ? new Set() : new Set(r.callouts.map((c) => c.id)))}
            >
              {allOpen ? 'Collapse all' : 'Expand all'}
            </button>
          )}
          <button type="button" className="text-btn copy-btn" onClick={() => void copy()} aria-live="polite">
            {copied === 'yes' ? <Check width={14} height={14} /> : <Copy width={14} height={14} />}
            {copied === 'yes' ? 'Copied' : copied === 'failed' ? "Couldn't copy" : 'Copy'}
          </button>
        </div>
      </header>

      {datums.length > 0 && (
        <ul className="datum-strip" aria-label="Datums">
          {datums.map((d) => (
            <li key={d.label}>
              <span className="datum-tag">{d.label}</span>
              <span>{d.kind ? humanize(d.kind) : 'Feature'}</span>
              <span className="muted">{d.feature}</span>
            </li>
          ))}
        </ul>
      )}

      {r.callouts.length === 0 ? (
        <p className="callouts-empty">No callouts. The engine found nothing to control on this part.</p>
      ) : (
        <div className="callout-scroll">
          <table className="callout-table">
            <thead>
              <tr>
                <th scope="col" className="c-feature">Feature</th>
                <th scope="col" className="c-size">Size</th>
                <th scope="col">Control</th>
                <th scope="col" className="c-datums">Datums</th>
              </tr>
            </thead>
            <tbody>
              {r.callouts.map((c) => {
                const isOpen = open.has(c.id)
                const detailId = `callout-${c.id}-detail`
                const ds = datumsOf(c)
                return (
                  <Fragment key={c.id}>
                    <tr
                      className={`callout-row${isOpen ? ' open' : ''}`}
                      data-callout={c.id}
                      onClick={(e) => {
                        // The button handles its own click; the rest of the row is a bigger target.
                        if (!(e.target as HTMLElement).closest('button')) toggle(c.id)
                      }}
                    >
                      <td className="c-feature">
                        <button
                          type="button"
                          className="row-toggle"
                          aria-expanded={isOpen}
                          aria-controls={detailId}
                          onClick={() => toggle(c.id)}
                        >
                          <Chevron className="chev" width={14} height={14} />
                          <span>{describeFeatures(c, r.features)}</span>
                          {datumOf(c, r) && <span className="muted">· datum {datumOf(c, r)}</span>}
                        </button>
                        {flagged.has(c.id) && (
                          <span className="row-warn" title="This callout has a warning">
                            <Warning width={14} height={14} aria-label="Warning" role="img" />
                          </span>
                        )}
                      </td>
                      <td className="c-size">{c.size ? formatSize(c.size) : <span className="muted">—</span>}</td>
                      <td>
                        <div className="fcf-stack">
                          {c.frames.length ? (
                            c.frames.map((f, i) => <ControlFrame key={i} frame={f} />)
                          ) : (
                            <span className="muted">Size only</span>
                          )}
                        </div>
                      </td>
                      <td className="c-datums">
                        {ds.length ? ds.map((d) => <span key={d} className="datum-tag small">{d}</span>) : <span className="muted">—</span>}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="callout-detail" id={detailId}>
                        <td colSpan={4}>
                          {c.rationale && <p className="rationale">{c.rationale}</p>}
                          <dl>
                            <div><dt>Callout</dt><dd>{c.id}</dd></div>
                            {c.rule && <div><dt>Rule</dt><dd><code>{c.rule}</code></dd></div>}
                            {c.features?.length ? <div><dt>Features</dt><dd>{c.features.join(', ')}</dd></div> : null}
                            <div><dt>As text</dt><dd><code>{calloutText(c)}</code></dd></div>
                          </dl>
                          {warnings.filter((w) => w.callout === c.id).map((w, i) => (
                            <p key={i} className="warning-line"><Warning width={14} height={14} /> {w.message}</p>
                          ))}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {(r.notes?.length ?? 0) > 0 && (
        <div className="callouts-notes">
          <div className="callouts-label">Notes</div>
          <ul>{r.notes!.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="callouts-warnings" role="note">
          <div className="callouts-label"><Warning width={14} height={14} /> {warnings.length === 1 ? '1 warning' : `${warnings.length} warnings`}</div>
          <ul>
            {warnings.map((w, i) => (
              <li key={i}>{w.callout && <strong>{w.callout}: </strong>}{w.message}</li>
            ))}
          </ul>
        </div>
      )}

      {r.profile && (
        <footer className="callouts-foot">
          Profile <code>{r.profile.id}</code>
          {overrides > 0 && ` · ${overrides === 1 ? '1 setting' : `${overrides} settings`} changed`}
        </footer>
      )}
    </section>
  )
}
