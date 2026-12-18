import { describe, expect, it } from 'vitest'
import gdt from '../../plugins/gdt.json'
import profile from '../../../contracts/profile.schema.json'
import { loadManifests } from '../plugins/registry'
import { buildFields, displayUnit, humanize, pruneOverrides, visibleAt } from './fields'
import type { Field, Schema } from './fields'
import { settingsSchemaFor, SCHEMAS } from './schemas'
import { validateValues } from './validate'
import { changedPaths, defaultsOf, diff, mergePatch, setAt } from './values'
import type { JsonObject } from './values'

// Carter's contracts/profile.schema.json (C2).
const schema = profile as unknown as Schema

/** Every leaf field, flattened, as "path:kind:level". */
function leaves(fields: Field[]): string[] {
  return fields.flatMap((f) => (f.kind === 'group' ? leaves(f.children) : [`${f.path.join('.')}:${f.kind}:${f.level}`]))
}

describe('fields from a schema', () => {
  const fields = buildFields(schema)
  const all = leaves(fields)

  it('skips identity and fixed fields (const or readOnly)', () => {
    expect(all.some((l) => /^(schema|id|label|standard|units|size_principle)[.:]/.test(l))).toBe(false)
  })

  it('has the 11 key and 74 advanced settings Carter lists', () => {
    expect(all.filter((l) => l.endsWith(':key'))).toHaveLength(11)
    expect(all.filter((l) => l.endsWith(':advanced'))).toHaveLength(74)
  })

  it('maps types to controls', () => {
    expect(all).toContain('inspection.cmm:boolean:key')
    expect(all).toContain('datums.setup:enum:key')
    expect(all).toContain('dimensions.decimal_places:number:key')
    expect(all).toContain('dimensions.fits.locating:string:key')
    expect(all).toContain('datums.user_selected.A:string:key')
    expect(all).toContain('holes.tapped.selected:json:advanced')
  })

  it('resolves $ref and keeps sibling keywords over it', () => {
    const find = (fs: Field[], p: string): Field | undefined =>
      fs.flatMap((f) => (f.kind === 'group' ? [f, ...f.children.flatMap((c) => (c.kind === 'group' ? [c, ...c.children] : [c]))] : [f]))
        .find((f) => f.path.join('.') === p)
    const tol = find(fields, 'holes.position')
    expect(tol).toMatchObject({ kind: 'number', unit: 'in/mm', title: 'Default hole tolerance (Ø position)', level: 'key' })
    const mc = find(fields, 'holes.clearance.material_condition')
    expect(mc).toMatchObject({ kind: 'enum', options: [{ value: 'MMC', label: 'MMC' }, { value: 'LMC', label: 'LMC' }, { value: 'RFS', label: 'RFS' }] })
  })

  it('children inherit x-level from their group', () => {
    expect(all).toContain('dimensions.tables.title_block.one_place:number:advanced')
  })

  it('without any x-level, settings default to advanced', () => {
    const f = buildFields({ type: 'object', properties: { a: { type: 'boolean' } } })
    expect(f[0].level).toBe('advanced')
  })

  it('key mode hides advanced-only groups; advanced mode shows them', () => {
    const dims = fields.find((f) => f.path.join('.') === 'dimensions')!
    const tables = dims.kind === 'group' ? dims.children.find((f) => f.path.join('.') === 'dimensions.tables')! : dims
    expect(visibleAt(tables, false)).toBe(false)
    expect(visibleAt(tables, true)).toBe(true)
    expect(visibleAt(dims, false)).toBe(true)
  })

  it('falls back to JSON editing for arrays', () => {
    const f = buildFields({ type: 'object', properties: { linear: { type: 'array', items: { type: 'array' } } } })
    expect(f[0].kind).toBe('json')
  })

  it('humanizes keys without a title', () => {
    expect(humanize('decimal_places')).toBe('Decimal places')
    expect(humanize('minFeatureArea')).toBe('Min Feature Area')
  })

  it('shows the profile’s own unit for "in/mm"', () => {
    expect(displayUnit('in/mm', 'inch')).toBe('in')
    expect(displayUnit('in/mm', 'mm')).toBe('mm')
    expect(displayUnit('in/mm', undefined)).toBe('in')
    expect(displayUnit('°', 'mm')).toBe('°')
    expect(displayUnit(undefined, 'mm')).toBeUndefined()
  })
})

describe('saved overrides after a schema change', () => {
  const fields = buildFields(schema)
  it('drops values under names the schema no longer has', () => {
    const old = { units: 'mm', rules: { fits: { locating: 'H7/h6' } }, inspection: { cmm: false } }
    expect(pruneOverrides(old, fields)).toEqual({ inspection: { cmm: false } })
  })
  it('keeps free-form contents of JSON settings', () => {
    const o = { holes: { tapped: { selected: { F012: { thread: '1/4-20 UNC-2B' } } } } }
    expect(pruneOverrides(o, fields)).toBe(o)
  })
  it('returns the same object when nothing is dropped', () => {
    const o = { datums: { user_selected: { A: 'F003' } } }
    expect(pruneOverrides(o, fields)).toBe(o)
  })
})

describe('defaults and overrides', () => {
  const defaults = defaultsOf(schema)

  it('collects nested defaults', () => {
    expect(defaults.units).toBe('inch')
    expect(defaults.inspection).toEqual({ cmm: true })
    expect((defaults.holes as JsonObject).position).toBe(0.01)
    expect((defaults.holes as JsonObject).clearance).toEqual({ material_condition: 'MMC' })
    expect((defaults.datums as JsonObject).user_selected).toBeNull()
  })

  it('the defaults are valid against the schema', () => {
    expect(validateValues(schema, defaults)).toEqual({})
  })

  it('overrides hold only what changed, nested', () => {
    let v = setAt(defaults, ['dimensions', 'decimal_places'], 2)
    v = setAt(v, ['datums', 'setup'], 'identify')
    expect(diff(defaults, v)).toEqual({ dimensions: { decimal_places: 2 }, datums: { setup: 'identify' } })
    expect(changedPaths(diff(defaults, v))).toEqual(['datums.setup', 'dimensions.decimal_places'])
  })

  it('setting a value back to its default removes the override', () => {
    const v = setAt(setAt(defaults, ['datums', 'setup'], 'manual'), ['datums', 'setup'], 'automatic')
    expect(diff(defaults, v)).toEqual({})
  })

  it('forcing datums starts from null, and clearing them again is no change', () => {
    const forced = setAt(defaults, ['datums', 'user_selected', 'A'], 'F003')
    expect(diff(defaults, forced)).toEqual({ datums: { user_selected: { A: 'F003' } } })
    const cleared = setAt(forced, ['datums', 'user_selected', 'A'], undefined)
    expect(diff(defaults, cleared)).toEqual({})
  })

  it('base + overrides round-trips through JSON Merge Patch', () => {
    const v = setAt(setAt(defaults, ['dimensions', 'fits', 'locating'], 'H7/h6'), ['inspection', 'cmm'], false)
    expect(mergePatch(defaults, diff(defaults, v))).toEqual(v)
  })

  it('merge patch null removes a key (RFC 7386)', () => {
    expect(mergePatch({ a: 1, b: { c: 2 } }, { b: null })).toEqual({ a: 1 })
  })
})

describe('validation', () => {
  const defaults = defaultsOf(schema)
  it('reports range errors by path, in plain words', () => {
    expect(validateValues(schema, setAt(defaults, ['dimensions', 'decimal_places'], 9))).toEqual({
      'dimensions.decimal_places': 'Must be at most 4',
    })
    expect(validateValues(schema, setAt(defaults, ['dimensions', 'decimal_places'], 2.5))).toEqual({
      'dimensions.decimal_places': 'Must be a whole number',
    })
    expect(validateValues(schema, setAt(defaults, ['holes', 'position'], 0))).toEqual({
      'holes.position': 'Must be more than 0',
    })
  })
  it('zero is allowed at MMC, refused at RFS, without leaking "else" errors', () => {
    expect(validateValues(schema, setAt(defaults, ['holes', 'clearance', 'value'], 0))).toEqual({})
    const rfs = setAt(setAt(defaults, ['holes', 'clearance', 'value'], 0), ['holes', 'clearance', 'material_condition'], 'RFS')
    expect(validateValues(schema, rfs)).toEqual({ 'holes.clearance.value': 'Must be more than 0' })
  })
  it('a modifier a control can’t take says what is allowed', () => {
    let v = setAt(defaults, ['datums', 'manual', 'A', 'characteristic'], 'flatness')
    v = setAt(v, ['datums', 'manual', 'A', 'material_condition'], 'MMC')
    expect(validateValues(schema, v)).toEqual({ 'datums.manual.A.material_condition': 'Must be RFS here' })
  })
  it('a value outside a list of options is "not allowed", not "must be <first option>"', () => {
    expect(validateValues(schema, setAt(defaults, ['datums', 'setup'], 'magic'))).toEqual({
      'datums.setup': 'Not one of the allowed values',
    })
  })
  it('reports format errors', () => {
    expect(validateValues(schema, setAt(defaults, ['datums', 'user_selected', 'A'], 'face 3'))).toEqual({
      'datums.user_selected.A': 'Not in the expected format',
    })
  })
})

describe('finding a plugin’s schema', () => {
  const { plugins } = loadManifests({ 'p/gdt.json': gdt })

  it('the GD&T manifest points at a bundled schema', () => {
    expect(settingsSchemaFor(plugins[0])).toEqual({ schema: SCHEMAS[gdt.settings_schema] })
  })
  it('a missing schema is an error, not a crash', () => {
    expect(settingsSchemaFor({ ...plugins[0], settings_schema: 'contracts/nope.json' })).toEqual({
      error: 'Settings schema not found: contracts/nope.json',
    })
  })
  it('a plugin without settings_schema has no settings', () => {
    expect(settingsSchemaFor({ ...plugins[0], settings_schema: undefined })).toBeNull()
  })
  it('the GD&T plugin uses Carter’s contract schema', () => {
    expect(gdt.settings_schema).toBe('contracts/profile.schema.json')
    expect(Object.keys(SCHEMAS)).toEqual(expect.arrayContaining(['contracts/plugin.schema.json', 'contracts/profile.schema.json']))
  })
})
