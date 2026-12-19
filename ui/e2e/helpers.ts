import type { Page } from '@playwright/test'

/** A tiny but valid-looking STEP file (starts with the ISO-10303-21 header). */
export function stepFile(name = 'nist_ctc_01.stp') {
  return {
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('ISO-10303-21;\nHEADER;\nENDSEC;\nDATA;\nENDSEC;\nEND-ISO-10303-21;\n'),
  }
}

export function textFile(name = 'notes.txt', text = 'hello') {
  return { name, mimeType: 'text/plain', buffer: Buffer.from(text) }
}

/** The composer's hidden file input. */
export const composerFileInput = (page: Page) => page.locator('form.composer input[type=file]')

/** Paste a file into the message box, as ⌘V after ⌘C in Finder would. */
export async function pasteFile(page: Page, name: string, contents: string) {
  await page.locator('.composer-input').focus()
  await page.evaluate(
    ([n, c]) => {
      const dt = new DataTransfer()
      dt.items.add(new File([c], n))
      document
        .querySelector('.composer-input')!
        .dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
    },
    [name, contents],
  )
}

/** Collect page errors and console errors, to assert none happened. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  return errors
}
