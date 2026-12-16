import { describe, expect, it } from 'vitest'
import gdt from '../../plugins/gdt.json'
import { DEFAULT_MAX_BYTES, acceptedExtensions, extensionOf, validateFile } from './registry'
import type { PluginManifest } from '../types'

// R1's file checks. They live in the plugin registry because each plugin
// declares the types, size limit and signature it accepts.
const plugins = [gdt as PluginManifest]
const on = new Set(['gdt'])
const off = new Set<string>()
const STEP = 'ISO-10303-21;\nHEADER;\n'

/**
 * A file for the checks. With `size`, a stand-in that reports that size
 * without allocating it (validateFile only reads name, size and the first bytes).
 */
function file(name: string, body: string, size?: number): File {
  if (size === undefined) return new File([body], name)
  const blob = new Blob([body])
  return { name, size, slice: (a?: number, b?: number) => blob.slice(a, b) } as unknown as File
}

describe('R1 file checks', () => {
  it('accepts a real STEP file', async () => {
    expect(await validateFile(file('part.stp', STEP), plugins, on)).toBeNull()
    expect(await validateFile(file('PART.STEP', STEP), plugins, on)).toBeNull()
  })
  it('rejects other file types and says which are supported', async () => {
    expect(await validateFile(file('notes.txt', 'hi'), plugins, on)).toBe('only .step, .stp files are supported')
  })
  it('rejects every file when no plugin is enabled', async () => {
    expect(await validateFile(file('part.stp', STEP), plugins, off)).toBe('enable a plugin to attach files')
  })
  it('rejects an empty file', async () => {
    expect(await validateFile(file('empty.stp', ''), plugins, on)).toBe('the file is empty')
  })
  it('rejects a file that is not really STEP', async () => {
    expect(await validateFile(file('fake.step', 'not a step file'), plugins, on)).toBe("doesn't look like a valid .step file")
  })
  it('ignores a byte-order mark and leading whitespace', async () => {
    expect(await validateFile(file('bom.stp', `\uFEFF  \n${STEP}`), plugins, on)).toBeNull()
  })
  it('rejects files over the 50 MB default', async () => {
    expect(DEFAULT_MAX_BYTES).toBe(50 * 1024 * 1024)
    expect(await validateFile(file('big.stp', STEP, DEFAULT_MAX_BYTES + 1), plugins, on)).toBe('larger than 50 MB')
    expect(await validateFile(file('ok.stp', STEP, DEFAULT_MAX_BYTES), plugins, on)).toBeNull()
  })
  it('respects a plugin’s own size limit', async () => {
    const small = [{ ...gdt, maxBytes: 1024 } as PluginManifest]
    expect(await validateFile(file('p.stp', STEP, 2048), small, on)).toBe('larger than 1 KB')
  })
  it('reads extensions case-insensitively', () => {
    expect(extensionOf('Part.Rev-C.STEP')).toBe('.step')
    expect(extensionOf('README')).toBe('')
    expect(acceptedExtensions(plugins, on)).toEqual(['.step', '.stp'])
    expect(acceptedExtensions(plugins, off)).toEqual([])
  })
})
