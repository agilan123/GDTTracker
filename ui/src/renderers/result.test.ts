import { describe, expect, it } from 'vitest'
import sample from './fixtures/result.ctc1.draft.json'
import {
  calloutText,
  datumList,
  datumOf,
  datumsOf,
  describeFeatures,
  formatSize,
  frameCells,
  num,
  overrideCount,
  parseResult,
  resultAsText,
  symbolFor,
  warningItems,
  zoneText,
} from './result'
import type { GdtResult, ResultCallout } from './result'

const parsed = parseResult(sample)
if (!('result' in parsed)) throw new Error(parsed.error)
const r: GdtResult = parsed.result
const callout = (id: string) => r.callouts.find((c) => c.id === id)!
const clone = () => JSON.parse(JSON.stringify(sample))

describe('R4 reading a result', () => {
  it('accepts the stand-in CTC 1 fixture', () => {
    expect(r.callouts).toHaveLength(8)
    expect(r.part.name).toBe('nist_ctc_01.stp')
  })
  it('accepts any 0.x version and ignores fields it does not know', () => {
    const x = clone()
    x.schema = 'gdt-result/0.7'
    x.something_new = { anything: true }
    expect('result' in parseResult(x)).toBe(true)
  })
  it('rejects a different major version, in plain words', () => {
    const x = clone()
    x.schema = 'gdt-result/1.0'
    expect(parseResult(x)).toEqual({ error: 'This UI reads gdt-result/0.x, but the result is gdt-result/1.0.' })
  })
  it('names the broken callout', () => {
    const x = clone()
    delete x.callouts[3].frames[0].zone.value
    expect(parseResult(x)).toEqual({ error: 'Callout C04 has a frame with no tolerance value.' })
    const y = clone()
    y.callouts[1].frames[0].datums = 'A'
    expect(parseResult(y)).toEqual({ error: "Callout C02 has datums that aren't a list of letters." })
  })
  it('rejects things that are not results', () => {
    expect(parseResult(null)).toEqual({ error: 'The result is not a JSON object.' })
    expect(parseResult([])).toEqual({ error: 'The result is not a JSON object.' })
    expect(parseResult({ schema: 'gdt-result/0.1', part: { name: 'p' } })).toEqual({ error: 'The result has no "callouts" list.' })
  })
  it('allows a result with no callouts', () => {
    const x = clone()
    x.callouts = []
    expect('result' in parseResult(x)).toBe(true)
  })
})

describe('R4 drawing callouts as text', () => {
  it('matches the README example exactly', () => {
    expect(calloutText(callout('C04'))).toBe('4× Ø25 ±0.2 |⌖|Ø0.4Ⓜ|A|B|C|')
  })
  it('rebuilds every callout’s "text" in the fixture from its parts', () => {
    for (const c of r.callouts) expect(calloutText(c), c.id).toBe(c.text)
  })
  it('formats sizes: symmetric, one-sided, none', () => {
    expect(formatSize({ nominal: 25, plus: 0.2, minus: 0.2, symbol: 'diameter' })).toBe('Ø25 ±0.2')
    expect(formatSize({ nominal: 8.5, plus: 0.1, minus: 0, symbol: 'diameter' })).toBe('Ø8.5 +0.1/0')
    expect(formatSize({ nominal: 60, plus: 0, minus: 0.05, symbol: 'diameter' })).toBe('Ø60 0/−0.05')
    expect(formatSize({ nominal: 50 })).toBe('50')
    expect(formatSize({ nominal: 5, plus: 0.1, minus: 0.1, symbol: 'radius' })).toBe('R5 ±0.1')
  })
  it('formats tolerance zones with modifiers and projected zones', () => {
    expect(zoneText({ characteristic: 'position', zone: { shape: 'diameter', value: 0.4 }, modifier: 'MMC' })).toBe('Ø0.4Ⓜ')
    expect(zoneText({ characteristic: 'position', zone: { shape: 'diameter', value: 0.4 }, modifier: 'LMC' })).toBe('Ø0.4Ⓛ')
    expect(zoneText({ characteristic: 'position', zone: { shape: 'diameter', value: 0.4 }, modifier: 'RFS' })).toBe('Ø0.4')
    expect(zoneText({ characteristic: 'flatness', zone: { shape: 'width', value: 0.05 } })).toBe('0.05')
    expect(zoneText({ characteristic: 'position', zone: { shape: 'diameter', value: 0.3 }, modifier: 'MMC', projected: 12 })).toBe('Ø0.3ⓂⓅ12')
  })
  it('splits a frame into boxed cells', () => {
    expect(frameCells(callout('C04').frames[0])).toEqual(['⌖', 'Ø0.4Ⓜ', 'A', 'B', 'C'])
    expect(frameCells(callout('C01').frames[0])).toEqual(['⏥', '0.05'])
  })
  it('has a symbol for all 14 ASME characteristics, and shows the name for unknown ones', () => {
    const names = ['straightness', 'flatness', 'circularity', 'cylindricity', 'profile_of_a_line', 'profile_of_a_surface', 'angularity',
      'perpendicularity', 'parallelism', 'position', 'concentricity', 'symmetry', 'circular_runout', 'total_runout']
    const symbols = names.map(symbolFor)
    expect(new Set(symbols).size).toBe(14)
    for (const s of symbols) expect([...s]).toHaveLength(1)
    expect(symbolFor('surface_finish')).toBe('Surface finish')
  })
  it('trims floating-point noise', () => {
    expect(num(0.1 + 0.2)).toBe('0.3')
    expect(num(25)).toBe('25')
    expect(num(0.00025)).toBe('0.0003')
  })
})

describe('R4 table contents', () => {
  it('describes what each callout is on', () => {
    expect(describeFeatures(callout('C04'), r.features)).toBe('4 holes')
    expect(describeFeatures(callout('C05'), r.features)).toBe('6 tapped holes')
    expect(describeFeatures(callout('C01'), r.features)).toBe('Plane')
    const unknown: ResultCallout = { id: 'X', frames: [], features: ['F999'], count: 2 }
    expect(describeFeatures(unknown, r.features)).toBe('2 features')
  })
  it('collects datums across composite frames without repeats', () => {
    expect(datumsOf(callout('C05'))).toEqual(['A', 'B', 'C'])
    expect(datumsOf(callout('C01'))).toEqual([])
  })
  it('knows which callouts sit on datum features', () => {
    expect(datumOf(callout('C01'), r)).toBe('A')
    expect(datumOf(callout('C03'), r)).toBe('C')
    expect(datumOf(callout('C04'), r)).toBeNull()
  })
  it('lists datums with their feature kind', () => {
    expect(datumList(r)).toEqual([
      { label: 'A', feature: 'F001', kind: 'plane' },
      { label: 'B', feature: 'F002', kind: 'plane' },
      { label: 'C', feature: 'F003', kind: 'plane' },
    ])
  })
  it('links warnings to callouts, from objects or from a leading id', () => {
    expect(warningItems(r).map((w) => w.callout)).toEqual(['C05', null])
    const x = { ...r, warnings: ['C02 is odd', 'F002 is odd', 'C99 is not a callout'] }
    expect(warningItems(x).map((w) => w.callout)).toEqual(['C02', null, null])
  })
  it('counts the user’s overrides as leaf values', () => {
    expect(overrideCount(r)).toBe(2)
    expect(overrideCount({ ...r, profile: { id: 'p', overrides: {} } })).toBe(0)
    expect(overrideCount({ ...r, profile: undefined })).toBe(0)
  })
  it('copies as plain text, one callout per line', () => {
    const lines = resultAsText(r).split('\n')
    expect(lines[0]).toBe('nist_ctc_01.stp (mm)')
    expect(lines).toContain('C04  4× Ø25 ±0.2 |⌖|Ø0.4Ⓜ|A|B|C|')
    expect(lines.at(-1)).toBe('Untoleranced dimensions per ISO 2768-mK.')
  })
})

describe('R4 names from Carter’s profile schema', () => {
  it('profile_surface and profile_line get their symbols', () => {
    expect(symbolFor('profile_surface')).toBe('⌓')
    expect(symbolFor('profile_line')).toBe('⌒')
  })
})
