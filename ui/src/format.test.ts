import { describe, expect, it } from 'vitest'
import { formatBytes } from './format'

describe('R1 file sizes', () => {
  it('shows bytes under 1 KB', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(812)).toBe('812 B')
  })
  it('shows KB and MB with at most one decimal and no trailing .0', () => {
    expect(formatBytes(1024)).toBe('1 KB')
    expect(formatBytes(1434)).toBe('1.4 KB')
    expect(formatBytes(50 * 1024 * 1024)).toBe('50 MB')
    expect(formatBytes(1.25 * 1024 * 1024)).toBe('1.3 MB')
  })
})
