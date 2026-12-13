import { rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { composerFileInput, stepFile, textFile } from './helpers'

/**
 * Regenerates the screenshots in docs/ui/img/ used by docs/ui/*.md.
 * Run with `npm run docs:screenshots`. Not part of the normal test run.
 */
const IMG = fileURLToPath(new URL('../../docs/ui/img/', import.meta.url))
const PLUGINS = fileURLToPath(new URL('../plugins/', import.meta.url))

async function shot(page: Page, name: string) {
  await page.waitForTimeout(400) // let entrance animations settle
  await page.screenshot({ path: `${IMG}${name}.png`, animations: 'disabled' })
}

for (const scheme of ['light', 'dark'] as const) {
  test(`R1 first screen (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await shot(page, `r1-empty-${scheme}`)
  })

  test(`R1 conversation (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await composerFileInput(page).setInputFiles(stepFile())
    await page.locator('.composer-input').fill('Generate GD&T for this part')
    await page.keyboard.press('Enter')
    await expect(page.locator('.msg.assistant')).toHaveCount(1)
    await composerFileInput(page).setInputFiles(stepFile('bracket_rev_c.step'))
    await shot(page, `r1-chat-${scheme}`)
  })
}

test('R1 thinking state', async ({ page }) => {
  await page.goto('/')
  await page.locator('.composer-input').fill('Explain how the datums were chosen')
  await page.keyboard.press('Enter')
  await expect(page.locator('.bubble.typing')).toBeVisible()
  await page.screenshot({ path: `${IMG}r1-thinking.png`, animations: 'disabled' })
})

test('R1 rejected files', async ({ page }) => {
  await page.goto('/')
  await composerFileInput(page).setInputFiles([
    stepFile('good.stp'),
    textFile('notes.txt'),
    { name: 'fake.step', mimeType: 'text/plain', buffer: Buffer.from('not a step file') },
  ])
  await expect(page.locator('.toast')).toBeVisible()
  await shot(page, 'r1-rejected')
})

test('R1 drag-and-drop overlay', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const dt = new DataTransfer()
    dt.items.add(new File(['ISO-10303-21;'], 'part.stp'))
    document.querySelector('.main')!.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, bubbles: true, cancelable: true }))
  })
  await shot(page, 'r1-drop')
})

test('R1 no plugin enabled', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('switch', { name: 'Enable GD&T' }).click()
  await shot(page, 'r1-no-plugin')
})

test('R2 a second plugin and a broken manifest', async ({ page }) => {
  const extra = `${PLUGINS}zz-docs-stackup.json`
  const broken = `${PLUGINS}zz-docs-broken.json`
  try {
    writeFileSync(extra, JSON.stringify({
      schema: 'plugin/0.1', id: 'stackup', name: 'Stack-up', description: 'Tolerance stack-up analysis',
      accepts: ['.csv'], suggestions: ['Run a stack-up on this assembly'],
      run: { method: 'POST', url: 'http://127.0.0.1:9000/run' },
    }))
    writeFileSync(broken, JSON.stringify({ schema: 'plugin/0.1', id: 'Stack Up', name: 'Broken', description: 'x', accepts: ['.csv'] }))
    await page.waitForTimeout(1500) // let the dev server notice the new files
    await page.goto('/')
    await expect(page.locator('.plugin-name')).toHaveText(['GD&T', 'Stack-up'])
    await page.locator('.plugin-errors summary').click()
    await shot(page, 'r2-plugins-and-error')
  } finally {
    rmSync(extra, { force: true })
    rmSync(broken, { force: true })
    // Wait until the dev server serves the app without them again, so later
    // screenshots don't show the demo plugins.
    await expect(async () => {
      await page.goto('/')
      await expect(page.locator('.plugin-name')).toHaveText(['GD&T'], { timeout: 500 })
    }).toPass({ timeout: 15_000 })
  }
})

const settingRow = (page: Page, path: string) => page.locator(`.set-row[data-path="${path}"]`)

for (const scheme of ['light', 'dark'] as const) {
  test(`R3 key settings (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await shot(page, `r3-key-${scheme}`)
  })
}

test('R3 changed settings and an error', async ({ page }) => {
  await page.goto('/')
  await settingRow(page, 'units').getByRole('radio', { name: 'mm' }).click()
  await settingRow(page, 'inspection.cmm').getByRole('switch').click()
  await settingRow(page, 'dimensions.decimal_places').getByRole('textbox').fill('9')
  await page.waitForTimeout(400)
  await page.locator('.sidebar').screenshot({ path: `${IMG}r3-changed.png`, animations: 'disabled' })
})

test('R3 advanced settings, full list', async ({ page }) => {
  await page.setViewportSize({ width: 1360, height: 2300 })
  await page.goto('/')
  await page.getByRole('switch', { name: 'Show advanced settings' }).click()
  await settingRow(page, 'datums.part_mode.prefer').getByRole('radio', { name: 'holes' }).click()
  await page.getByText('Sent to the plugin').click()
  await page.waitForTimeout(400)
  await page.locator('.sidebar').screenshot({ path: `${IMG}r3-advanced.png`, animations: 'disabled' })
})
