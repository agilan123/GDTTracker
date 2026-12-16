import { describe, expect, it } from 'vitest'
import { placeholderReply } from './placeholder'

describe('R1 placeholder reply', () => {
  it('names a single file', () => {
    expect(placeholderReply(['bracket.step'], 0)).toMatch(/^Got bracket\.step\. The assistant isn't connected yet/)
  })
  it('counts several files', () => {
    expect(placeholderReply(['a.stp', 'b.stp'], 0)).toMatch(/^Got 2 files\./)
  })
  it('says nothing about files or settings when there are none', () => {
    expect(placeholderReply([], 0)).toMatch(/^The assistant isn't connected yet/)
  })
  it('counts changed settings (R3)', () => {
    expect(placeholderReply([], 1)).toContain('1 setting changed from the defaults.')
    expect(placeholderReply([], 3)).toContain('3 settings changed from the defaults.')
  })
  it('says plainly when a sample result is shown (R4)', () => {
    const t = placeholderReply(['part.stp'], 0, true)
    expect(t).toContain('sample result')
    expect(t).toContain("It isn't from your file.")
  })
})
