import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { composerFileInput, stepFile, trackErrors } from './helpers'

// R4: callout table. Until R5 calls the engine, sending a STEP file shows a
// labelled sample result (ui/src/renderers/fixtures/result.ctc1.draft.json).

const table = (page: Page) => page.getByRole('region', { name: 'GD&T callouts for nist_ctc_01.stp' })
const row = (page: Page, id: string) => page.locator(`tr.callout-row[data-callout="${id}"]`)

async function sendStep(page: Page, text = 'Generate GD&T for this part') {
  await composerFileInput(page).setInputFiles(stepFile())
  await page.locator('.composer-input').fill(text)
  await page.keyboard.press('Enter')
  await expect(table(page)).toBeVisible()
}

test.describe('R4 callout table', () => {
  let errors: string[]
  test.beforeEach(async ({ page }) => {
    errors = trackErrors(page)
    await page.goto('/')
  })
  test.afterEach(() => expect(errors, 'no console or page errors').toEqual([]))

  test('a STEP file gets a labelled sample result card', async ({ page }) => {
    await sendStep(page)
    await expect(page.locator('.msg.assistant .bubble')).toContainText("It isn't from your file.")
    await expect(table(page).locator('.badge')).toHaveText('Sample')
    await expect(table(page).locator('.callouts-facts')).toHaveText('8 callouts · 3 datums · mm · 120 faces')
    await expect(page.locator('tr.callout-row')).toHaveCount(8)
  })

  test('a message without a STEP file gets no card', async ({ page }) => {
    await page.locator('.composer-input').fill('Explain how the datums were chosen')
    await page.keyboard.press('Enter')
    await expect(page.locator('.msg.assistant .bubble')).toContainText("The assistant isn't connected yet")
    await expect(page.locator('.result-card')).toHaveCount(0)
  })

  test('draws the feature control frame as boxed cells', async ({ page }) => {
    await sendStep(page)
    const frame = row(page, 'C04').locator('.fcf')
    await expect(frame.locator('.fcf-cell')).toHaveText(['⌖', 'Ø0.4Ⓜ', 'A', 'B', 'C'])
    await expect(row(page, 'C04')).toContainText('4 holes')
    await expect(row(page, 'C04')).toContainText('Ø25 ±0.2')
    // Composite frame: two stacked frames in one row
    await expect(row(page, 'C05').locator('.fcf')).toHaveCount(2)
    // Datum features say which datum they are
    await expect(row(page, 'C01')).toContainText(/Plane\s*· datum A/)
  })

  test('clicking a row shows its rationale; clicking again hides it', async ({ page }) => {
    await sendStep(page)
    const toggle = row(page, 'C04').getByRole('button')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await row(page, 'C04').locator('.c-size').click() // anywhere on the row
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const detail = page.locator('#callout-C04-detail')
    await expect(detail).toContainText('Pattern of 4 holes perpendicular to A')
    await expect(detail).toContainText('pattern_position')
    await expect(detail).toContainText('4× Ø25 ±0.2 |⌖|Ø0.4Ⓜ|A|B|C|')
    await toggle.click()
    await expect(detail).toHaveCount(0)
  })

  test('rows open from the keyboard', async ({ page }) => {
    await sendStep(page)
    await row(page, 'C02').getByRole('button').focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#callout-C02-detail')).toBeVisible()
    await page.keyboard.press('Space')
    await expect(page.locator('#callout-C02-detail')).toHaveCount(0)
  })

  test('Expand all and Collapse all', async ({ page }) => {
    await sendStep(page)
    await table(page).getByRole('button', { name: 'Expand all' }).click()
    await expect(page.locator('tr.callout-detail')).toHaveCount(8)
    await table(page).getByRole('button', { name: 'Collapse all' }).click()
    await expect(page.locator('tr.callout-detail')).toHaveCount(0)
  })

  test('the warned callout is flagged and its warning shows in the detail', async ({ page }) => {
    await sendStep(page)
    await expect(row(page, 'C05').locator('.row-warn')).toBeVisible()
    await expect(page.locator('.row-warn')).toHaveCount(1)
    await expect(table(page).locator('.callouts-warnings')).toContainText('2 warnings')
    await row(page, 'C05').getByRole('button').click()
    await expect(page.locator('#callout-C05-detail .warning-line')).toContainText('tighter than 0.05')
  })

  test('Copy puts every callout on the clipboard as text', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await sendStep(page)
    await table(page).getByRole('button', { name: 'Copy' }).click()
    await expect(table(page).getByRole('button', { name: 'Copied' })).toBeVisible()
    const clip = await page.evaluate(() => navigator.clipboard.readText())
    expect(clip.split('\n')[0]).toBe('nist_ctc_01.stp (mm)')
    expect(clip).toContain('C04  4× Ø25 ±0.2 |⌖|Ø0.4Ⓜ|A|B|C|')
  })

  test('the table fits the chat column without sideways scrolling', async ({ page }) => {
    await sendStep(page)
    const scroll = page.locator('.callout-scroll')
    const [client, content] = await scroll.evaluate((el) => [el.clientWidth, el.scrollWidth])
    expect(content).toBeLessThanOrEqual(client)
  })

  test('on a narrow window the table scrolls inside its card, not the page', async ({ page }) => {
    await page.setViewportSize({ width: 420, height: 800 })
    await page.goto('/')
    await sendStep(page)
    const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(pageOverflow).toBeLessThanOrEqual(0)
  })

  test('a new chat clears the result', async ({ page }) => {
    await sendStep(page)
    await page.keyboard.press('ControlOrMeta+k')
    await expect(page.locator('.result-card')).toHaveCount(0)
  })
})
