import { describe, expect, it } from 'vitest'
import gdt from '../../plugins/gdt.json'
import { activeTools, loadManifests, pluginForTool } from './registry'

const fake = {
  schema: 'plugin/0.1',
  id: 'stackup',
  name: 'Stack-up',
  description: 'A second plugin, only for this test',
  accepts: ['.csv'],
  run: { method: 'POST', url: 'http://127.0.0.1:9000/run' },
}

describe('loadManifests', () => {
  it('accepts the real GD&T manifest', () => {
    const { plugins, errors } = loadManifests({ '../../plugins/gdt.json': gdt })
    expect(errors).toEqual([])
    expect(plugins.map((p) => p.id)).toEqual(['gdt'])
  })

  it('picks up a second plugin with no code changes, sorted by file name', () => {
    const { plugins, errors } = loadManifests({ 'p/zz.json': gdt, 'p/aa.json': fake })
    expect(errors).toEqual([])
    expect(plugins.map((p) => p.id)).toEqual(['stackup', 'gdt'])
  })

  it('rejects a broken manifest with a readable reason and keeps the rest', () => {
    const broken = { ...fake, id: 'Bad Id', run: undefined, extra: 1 }
    const { plugins, errors } = loadManifests({ 'p/gdt.json': gdt, 'p/broken.json': broken })
    expect(plugins.map((p) => p.id)).toEqual(['gdt'])
    expect(errors).toHaveLength(1)
    expect(errors[0].source).toBe('broken.json')
    expect(errors[0].message).toMatch(/missing "run"|unknown field "extra"|id/)
  })

  it('rejects the wrong contract version', () => {
    const { errors } = loadManifests({ 'p/old.json': { ...fake, schema: 'plugin/0.0' } })
    expect(errors[0].message).toBe('schema: must be "plugin/0.1"')
  })

  it('rejects a duplicate id', () => {
    const { plugins, errors } = loadManifests({ 'p/a.json': gdt, 'p/b.json': gdt })
    expect(plugins).toHaveLength(1)
    expect(errors).toEqual([{ source: 'b.json', message: 'id "gdt" is already used by a.json' }])
  })

  it('is deterministic', () => {
    const input = { 'p/b.json': gdt, 'p/a.json': fake }
    expect(JSON.stringify(loadManifests(input))).toBe(JSON.stringify(loadManifests(input)))
  })
})

describe('tools', () => {
  const { plugins } = loadManifests({ 'p/gdt.json': gdt, 'p/fake.json': fake })
  it('lists tools only from enabled plugins', () => {
    expect(activeTools(plugins, new Set(['gdt', 'stackup'])).map((t) => t.name)).toEqual(['generate_gdt'])
    expect(activeTools(plugins, new Set(['stackup']))).toEqual([])
  })
  it('routes a tool call back to its plugin', () => {
    expect(pluginForTool(plugins, 'generate_gdt')?.run.url).toBe('http://127.0.0.1:8001/v1/analyze')
  })
})

describe('schema details', () => {
  it('requires lower-case extensions with a dot', () => {
    const { errors } = loadManifests({ 'p/x.json': { ...fake, accepts: ['.CSV'] } })
    expect(errors[0].message).toMatch(/^accepts\.0: must match pattern/)
  })
  it('allows an owner $comment', () => {
    const { errors } = loadManifests({ 'p/x.json': { ...fake, $comment: 'OWNER: Rahul' } })
    expect(errors).toEqual([])
  })
})
