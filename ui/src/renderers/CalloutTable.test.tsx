import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import gdt from '../../plugins/gdt.json'
import { ResultCard } from '../components/ResultCard'
import type { PluginManifest } from '../types'
import { CalloutTable } from './CalloutTable'
import sample from './fixtures/result.ctc1.draft.json'
import { RENDERERS, missingRenderers, rendererFor } from './index'

// Renders to HTML without a browser. Clicking and copying are covered by e2e/r4-callouts.spec.ts.
const html = renderToStaticMarkup(<CalloutTable result={sample} label="Sample" />)
const count = (re: RegExp) => html.match(re)?.length ?? 0
/** Visible text of some markup: tags dropped, entities decoded. */
const text = (h: string) =>
  h.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ')

describe('R4 callout table markup', () => {
  it('has one row per callout and all rows start collapsed', () => {
    expect(count(/class="callout-row"/g)).toBe(8)
    expect(count(/aria-expanded="false"/g)).toBe(8)
    expect(html).not.toContain('callout-detail')
  })
  it('draws each frame as boxed cells', () => {
    // 8 callouts, C05 has 2 frames → 9 frames
    expect(count(/class="fcf"/g)).toBe(9)
    expect(html).toContain('aria-label="Position Ø0.4Ⓜ A B C"')
  })
  it('shows the header facts, the sample badge, notes, warnings and profile', () => {
    expect(html).toContain('8 callouts · 3 datums · mm · 120 faces')
    expect(html).toContain('<span class="badge">Sample</span>')
    expect(html).toContain('UNLESS OTHERWISE SPECIFIED')
    expect(html).toContain('2 warnings')
    expect(html).toContain('asme-y14.5-2018_iso2768-mK')
    expect(html).toContain('2 settings changed')
  })
  it('flags the callout that has a warning', () => {
    expect(count(/class="row-warn"/g)).toBe(1)
  })
  it('shows a readable error instead of crashing on a bad result', () => {
    const bad = renderToStaticMarkup(<CalloutTable result={{ schema: 'gdt-result/2.0' }} />)
    expect(bad).toContain('role="alert"')
    expect(bad).toContain('This UI reads gdt-result/0.x, but the result is gdt-result/2.0.')
  })
  it('says so when there are no callouts', () => {
    const empty = renderToStaticMarkup(<CalloutTable result={{ ...sample, callouts: [], warnings: [] }} />)
    expect(empty).toContain('No callouts.')
    expect(empty).not.toContain('Expand all')
  })
})

describe('R4 renderer registry', () => {
  const plugin = gdt as PluginManifest
  it('the GD&T plugin now gets the callout table', () => {
    expect(RENDERERS['callout-table']).toBe(CalloutTable)
    expect(rendererFor(plugin)).toBe(CalloutTable)
    expect(missingRenderers(plugin)).toEqual(['part-viewer-3d']) // R6
  })
  it('a plugin with no known renderer still shows its raw result', () => {
    const other = { ...plugin, id: 'x', name: 'Other', renderers: ['chart'] }
    const out = text(renderToStaticMarkup(<ResultCard result={{ pluginId: 'x', data: { a: 1 } }} plugins={[other]} />))
    expect(out).toContain("This app can't draw Other results yet (needs chart).")
    expect(out).toContain('Raw result')
  })
  it('a result from a plugin that is not installed says so', () => {
    const out = text(renderToStaticMarkup(<ResultCard result={{ pluginId: 'gone', data: {} }} plugins={[plugin]} />))
    expect(out).toContain('The plugin "gone" isn\'t installed.')
  })
})
