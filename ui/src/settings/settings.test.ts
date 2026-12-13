import { describe, expect, it } from 'vitest'
import gdt from '../../plugins/gdt.json'
import standIn from '../../plugins/schemas/gdt-profile.draft.schema.json'
import { loadManifests } from '../plugins/registry'
import { buildFields, humanize, visibleAt } from './fields'
import type { Field, Schema } from './fields'
import { settingsSchemaFor, SCHEMAS } from './schemas'
import { validateValues } from './validate'
import { changedPaths, defaultsOf, diff, mergePatch, setAt } from './values'
import type { JsonObject } from './values'

const schema = standIn as Schema

/** Every leaf field, flattened, as "path:kind:level". */
function leaves(fields: Field[]): string[] {
  return fields.flatMap((f) => (f.kind === 'group' ? leaves(f.children) : [`${f.path.join('.')}:${f.kind}:${f.level}`]))
}

describe('fields from a schema', () => {
  const fields = buildFields(schema)
  const all = leaves(fields)

  it('skips identity fields (const or readOnly)', () => {
    expect(all.some((l) => /^(schema|id|label):/.test(l))).toBe(false)
  })

  it('maps types to controls', () => {
    expect(all).toContain('units:enum:key')
    expect(all).toContain('size_principle:enum:advanced')
    expect(all).toContain('inspection.cmm:boolean:key')
    expect(all).toContain('dimensions.decimal_places:number:key')
    expect(all).toContain('rules.fits.locating:string:key')
    expect(all).toContain('datums.user_selected.A:string:key')
  })

  it('resolves $ref and keeps sibling keywords over it', () => {
    const find = (fs: Field[], p: string): Field | undefined =>
      fs.flatMap((f) => (f.kind === 'group' ? [f, ...f.children.flatMap((c) => (c.kind === 'group' ? [c, ...c.children] : [c]))] : [f]))
        .find((f) => f.path.join('.') === p)
    const tol = find(fields, 'rules.tapped_hole_position.value')
    expect(tol).toMatchObject({ kind: 'number', unit: 'in', title: 'Position tolerance (Ø)', level: 'key' })
    const mc = find(fields, 'rules.datum_b_control.material_condition')
    expect(mc).toMatchObject({ kind: 'enum', options: [{ value: 'MMC', label: 'MMC' }, { value: 'LMC', label: 'LMC' }, { value: 'RFS', label: 'RFS' }] })
  })

  it('children inherit x-level from their group', () => {
    expect(all).toContain('tables.title_block.one_place:number:advanced')
  })

  it('without any x-level, settings default to advanced', () => {
    const f = buildFields({ type: 'object', properties: { a: { type: 'boolean' } } })
    expect(f[0].level).toBe('advanced')
  })

  it('key mode hides advanced-only groups; advanced mode shows them', () => {
    const tables = fields.find((f) => f.path.join('.') === 'tables')!
    expect(visibleAt(tables, false)).toBe(false)
    expect(visibleAt(tables, true)).toBe(true)
    const dims = fields.find((f) => f.path.join('.') === 'dimensions')!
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
})

describe('defaults and overrides', () => {
  const defaults = defaultsOf(schema)

  it('collects nested defaults', () => {
    expect(defaults.units).toBe('inch')
    expect(defaults.dimensions).toEqual({ explicit_tolerances: true, decimal_places: 3 })
    expect((defaults.rules as JsonObject).tapped_hole_position).toEqual({ value: 0.01, projected: true })
    expect((defaults.datums as JsonObject).user_selected).toBeNull()
  })

  it('the defaults are valid against the schema', () => {
    expect(validateValues(schema, defaults)).toEqual({})
  })

  it('overrides hold only what changed, nested', () => {
    let v = setAt(defaults, ['dimensions', 'decimal_places'], 2)
    v = setAt(v, ['units'], 'mm')
    expect(diff(defaults, v)).toEqual({ dimensions: { decimal_places: 2 }, units: 'mm' })
    expect(changedPaths(diff(defaults, v))).toEqual(['dimensions.decimal_places', 'units'])
  })

  it('setting a value back to its default removes the override', () => {
    const v = setAt(setAt(defaults, ['units'], 'mm'), ['units'], 'inch')
    expect(diff(defaults, v)).toEqual({})
  })

  it('forcing datums starts from null, and clearing them again is no change', () => {
    const forced = setAt(defaults, ['datums', 'user_selected', 'A'], 'F003')
    expect(diff(defaults, forced)).toEqual({ datums: { user_selected: { A: 'F003' } } })
    const cleared = setAt(forced, ['datums', 'user_selected', 'A'], undefined)
    expect(diff(defaults, cleared)).toEqual({})
  })

  it('base + overrides round-trips through JSON Merge Patch', () => {
    const v = setAt(setAt(defaults, ['rules', 'fits', 'locating'], 'H7/h6'), ['inspection', 'cmm'], false)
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
    expect(validateValues(schema, setAt(defaults, ['rules', 'tapped_hole_position', 'value'], 0))).toEqual({
      'rules.tapped_hole_position.value': 'Must be more than 0',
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
  it('contracts and stand-ins are keyed by repo path', () => {
    expect(Object.keys(SCHEMAS)).toEqual(
      expect.arrayContaining(['contracts/plugin.schema.json', 'ui/plugins/schemas/gdt-profile.draft.schema.json']),
    )
  })
})
