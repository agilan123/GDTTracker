import { writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { composerFileInput, pasteFile, stepFile, textFile, trackErrors } from './helpers'

// R1: app shell. Chat layout, plugin toggle, file upload, sending, shortcuts.

test.describe('R1 app shell', () => {
  let errors: string[]
  test.beforeEach(async ({ page }) => {
    errors = trackErrors(page)
    await page.goto('/')
  })
  test.afterEach(() => expect(errors, 'no console or page errors').toEqual([]))

  test('first screen shows the headline, drop card and suggestions', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'What are we building today?' })).toBeVisible()
    await expect(page.locator('.drop-card')).toContainText('.step .stp')
    await expect(page.locator('.suggestion')).toHaveText([
      'Generate GD&T for this part',
      'Explain how the datums were chosen',
      'Use ISO GPS instead of ASME',
    ])
  })

  test('a suggestion fills the message box without sending', async ({ page }) => {
    await page.locator('.suggestion').first().click()
    await expect(page.locator('.composer-input')).toHaveValue('Generate GD&T for this part')
    await expect(page.locator('.composer-input')).toBeFocused()
    await expect(page.locator('.msg')).toHaveCount(0)
  })

  test('accepts STEP files and rejects others with one notice', async ({ page }, testInfo) => {
    // Playwright can't pass buffers over 50 MB, so the oversized file goes on disk.
    const big = testInfo.outputPath('big.stp')
    writeFileSync(big, Buffer.alloc(50 * 1024 * 1024 + 1))
    await composerFileInput(page).setInputFiles([
      stepFile('good.stp'),
      textFile('notes.txt'),
      { name: 'fake.step', mimeType: 'text/plain', buffer: Buffer.from('not a step file') },
      { name: 'empty.stp', mimeType: 'application/octet-stream', buffer: Buffer.alloc(0) },
    ])
    await composerFileInput(page).setInputFiles(big)
    await expect(page.locator('.composer .file-name')).toHaveText(['good.stp'])
    // The second pick replaces the first notice, so check the big file's last.
    await expect(page.locator('.toast')).toContainText('big.stp: larger than 50 MB')
  })

  test('rejected files are listed in one notice', async ({ page }) => {
    await composerFileInput(page).setInputFiles([
      stepFile('good.stp'),
      textFile('notes.txt'),
      { name: 'fake.step', mimeType: 'text/plain', buffer: Buffer.from('not a step file') },
      { name: 'empty.stp', mimeType: 'application/octet-stream', buffer: Buffer.alloc(0) },
    ])
    await expect(page.locator('.composer .file-name')).toHaveText(['good.stp'])
    const toast = page.locator('.toast')
    await expect(toast).toContainText('notes.txt: only .step, .stp files are supported')
    await expect(toast).toContainText("fake.step: doesn't look like a valid .step file")
    await expect(toast).toContainText('empty.stp: the file is empty')
  })

  test('the notice sits above the message box, never over it', async ({ page }) => {
    await composerFileInput(page).setInputFiles([stepFile('a.stp'), stepFile('b.stp'), textFile('notes.txt')])
    const toast = await page.locator('.toast').boundingBox()
    const composer = await page.locator('form.composer').boundingBox()
    expect(toast!.y + toast!.height).toBeLessThanOrEqual(composer!.y)
  })

  test('a STEP header after a byte-order mark and spaces is accepted', async ({ page }) => {
    await composerFileInput(page).setInputFiles({
      name: 'bom.stp',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('﻿  ISO-10303-21;\n'),
    })
    await expect(page.locator('.composer .file-name')).toHaveText(['bom.stp'])
  })

  test('a chip can be removed before sending', async ({ page }) => {
    await composerFileInput(page).setInputFiles(stepFile('a.stp'))
    await page.getByRole('button', { name: 'Remove a.stp' }).click()
    await expect(page.locator('.composer .file-chip')).toHaveCount(0)
  })

  test('pasting a file attaches it', async ({ page }) => {
    await pasteFile(page, 'pasted.step', 'ISO-10303-21;\n')
    await expect(page.locator('.composer .file-name')).toHaveText(['pasted.step'])
  })

  test('sending shows the message, a thinking state, then a reply', async ({ page }) => {
    await composerFileInput(page).setInputFiles(stepFile())
    await page.locator('.composer-input').fill('Generate GD&T for this part')
    await page.keyboard.press('Enter')

    await expect(page.locator('.msg.user .bubble')).toHaveText('Generate GD&T for this part')
    await expect(page.locator('.msg.user .file-name')).toHaveText('nist_ctc_01.stp')
    await expect(page.locator('.bubble.typing')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
    await expect(page.locator('.composer-input')).toHaveValue('')

    await expect(page.locator('.msg.assistant .bubble')).toContainText('Got nist_ctc_01.stp.')
    await expect(page.locator('.bubble.typing')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled()
  })

  test('Esc stops the reply and no late reply arrives', async ({ page }) => {
    await page.locator('.composer-input').fill('hello')
    await page.keyboard.press('Enter')
    await expect(page.locator('.bubble.typing')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.bubble.typing')).toHaveCount(0)
    await page.waitForTimeout(1200) // longer than the placeholder delay
    await expect(page.locator('.msg')).toHaveCount(1)
  })

  test('Shift+Enter adds a new line instead of sending', async ({ page }) => {
    const input = page.locator('.composer-input')
    await input.fill('line1')
    await input.press('Shift+Enter')
    await input.pressSequentially('line2')
    await expect(input).toHaveValue('line1\nline2')
    await expect(page.locator('.msg')).toHaveCount(0)
  })

  test('Esc clears the message box and its files', async ({ page }) => {
    await composerFileInput(page).setInputFiles(stepFile())
    await page.locator('.composer-input').fill('draft')
    await page.keyboard.press('Escape')
    await expect(page.locator('.composer-input')).toHaveValue('')
    await expect(page.locator('.composer .file-chip')).toHaveCount(0)
  })

  test('⌘K starts a new chat and ⌘/ toggles the sidebar', async ({ page }) => {
    await page.locator('.composer-input').fill('hello')
    await page.keyboard.press('Enter')
    await expect(page.locator('.msg.assistant')).toHaveCount(1)
    await page.keyboard.press('ControlOrMeta+k')
    await expect(page.locator('.msg')).toHaveCount(0)
    await expect(page.locator('.empty')).toBeVisible()

    await page.keyboard.press('ControlOrMeta+/')
    await expect(page.locator('.sidebar')).toHaveClass(/closed/)
    await page.keyboard.press('ControlOrMeta+/')
    await expect(page.locator('.sidebar')).not.toHaveClass(/closed/)
  })

  test('with every plugin off, no file is accepted', async ({ page }) => {
    await page.getByRole('switch', { name: 'Enable GD&T' }).click()
    await expect(page.locator('.pill')).toHaveCount(0)
    await expect(page.locator('.drop-card')).toBeDisabled()
    await composerFileInput(page).setInputFiles(stepFile())
    await expect(page.locator('.toast')).toContainText('enable a plugin to attach files')
    await expect(page.locator('.composer .file-chip')).toHaveCount(0)
  })
})
