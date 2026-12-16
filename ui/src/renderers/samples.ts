import ctc1 from './fixtures/result.ctc1.draft.json'

/**
 * Sample results shown, clearly labelled, until R5 calls the real engine.
 * Keyed by plugin id. Switch to contracts/fixtures/result.ctc1.json when
 * Agilan writes it.
 */
export const SAMPLE_RESULTS: Record<string, unknown> = {
  gdt: ctc1,
}
