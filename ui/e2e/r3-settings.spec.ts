import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { trackErrors } from './helpers'

// R3: settings form generated from the plugin's settings_schema (for GD&T, the
// stand-in ui/plugins/schemas/gdt-profile.draft.schema.json until Carter's C2).

const form = (page: Page) => page.getByLabel('GD&T settings')
const row = (page: Page, path: string) => page.locator(`.set-row[data-path="${path}"]`)
const advanced = (page: Page) => page.getByRole('switch', { name: 'Show advanced settings' })
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('gdttracker.overrides') ?? '{}'))

test.describe('R3 settings form', () => {
  let errors: string[]
  test.beforeEach(async ({ page }) => {
    errors = trackErrors(page)
    await page.goto('/')
  })
  test.afterEach(() => expect(errors, 'no console or page errors').toEqual([]))

  test('shows key settings by default and hides advanced ones', async ({ page }) => {
    await expect(form(page)).toBeVisible()
    await expect(row(page, 'units')).toBeVisible()
    await expect(row(page, 'inspection.cmm')).toBeVisible()
    await expect(row(page, 'dimensions.decimal_places')).toBeVisible()
    await expect(row(page, 'size_principle')).toHaveCount(0)
    await expect(row(page, 'tables.title_block.one_place')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Title block' })).toHaveCount(0)
  })

  test('advanced mode shows everything and is remembered', async ({ page }) => {
    await advanced(page).click()
    await expect(row(page, 'size_principle')).toBeVisible()
    await expect(row(page, 'tables.title_block.one_place')).toBeVisible()
    await expect(row(page, 'warnings.tight_tolerance')).toBeVisible()
    await page.reload()
    await expect(advanced(page)).toHaveAttribute('aria-checked', 'true')
    await expect(row(page, 'size_principle')).toBeVisible()
  })

  test('controls match the schema: switch, segmented, number with unit, text', async ({ page }) => {
    await expect(row(page, 'inspection.cmm').getByRole('switch')).toHaveAttribute('aria-checked', 'true')
    await expect(row(page, 'units').getByRole('radio', { name: 'inch' })).toHaveAttribute('aria-checked', 'true')
    await expect(row(page, 'dimensions.decimal_places').getByRole('textbox')).toHaveValue('3')
    await expect(row(page, 'rules.tapped_hole_position.value')).toContainText('in')
    await expect(row(page, 'rules.tapped_hole_position.value').getByRole('textbox')).toHaveValue('0.01')
    await expect(row(page, 'rules.fits.locating').getByRole('textbox')).toHaveValue('H7/g6')
  })

  test('a change shows a dot and a count, and saves only the changed value', async ({ page }) => {
    await row(page, 'units').getByRole('radio', { name: 'mm' }).click()
    await row(page, 'dimensions.decimal_places').getByRole('textbox').fill('2')
    await expect(form(page)).toContainText('2 changed')
    await expect(row(page, 'units').getByRole('button', { name: 'Reset Units' })).toBeVisible()
    expect(await saved(page)).toEqual({ gdt: { dimensions: { decimal_places: 2 }, units: 'mm' } })
  })

  test('the overrides survive a reload', async ({ page }) => {
    await row(page, 'inspection.cmm').getByRole('switch').click()
    await page.reload()
    await expect(row(page, 'inspection.cmm').getByRole('switch')).toHaveAttribute('aria-checked', 'false')
    await expect(form(page)).toContainText('1 changed')
  })

  test('clicking the dot resets one setting; Reset clears them all', async ({ page }) => {
    await row(page, 'units').getByRole('radio', { name: 'mm' }).click()
    await row(page, 'inspection.cmm').getByRole('switch').click()
    await row(page, 'units').getByRole('button', { name: 'Reset Units' }).click()
    await expect(row(page, 'units').getByRole('radio', { name: 'inch' })).toHaveAttribute('aria-checked', 'true')
    await expect(form(page)).toContainText('1 changed')
    await form(page).getByRole('button', { name: 'Reset', exact: true }).click()
    await expect(form(page)).not.toContainText('changed')
    expect(await saved(page)).toEqual({})
  })

  test('changing a value back to the default is not a change', async ({ page }) => {
    const input = row(page, 'dimensions.decimal_places').getByRole('textbox')
    await input.fill('2')
    await input.fill('3')
    await expect(form(page)).not.toContainText('changed')
  })

  test('out-of-range and malformed values show an error', async ({ page }) => {
    await row(page, 'dimensions.decimal_places').getByRole('textbox').fill('9')
    await expect(row(page, 'dimensions.decimal_places').getByRole('alert')).toHaveText('Must be at most 4')
    await row(page, 'datums.user_selected.A').getByRole('textbox').fill('face 3')
    await expect(row(page, 'datums.user_selected.A').getByRole('alert')).toHaveText('Not in the expected format')
    await row(page, 'datums.user_selected.A').getByRole('textbox').fill('F003')
    await expect(row(page, 'datums.user_selected.A').getByRole('alert')).toHaveCount(0)
  })

  test('a half-typed number is kept while typing and not saved', async ({ page }) => {
    const input = row(page, 'rules.tapped_hole_position.value').getByRole('textbox')
    await input.fill('')
    await expect(input).toHaveValue('')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(await saved(page)).toEqual({})
    await input.fill('0.005')
    await expect(form(page)).toContainText('1 changed')
  })

  test('advanced mode shows exactly what will be sent', async ({ page }) => {
    await row(page, 'datums.user_selected.A').getByRole('textbox').fill('F003')
    await advanced(page).click()
    await row(page, 'datums.part_mode.prefer').getByRole('radio', { name: 'holes' }).click()
    await page.getByText('Sent to the plugin').click()
    const sent = JSON.parse((await page.locator('.settings-json pre').textContent())!)
    expect(sent).toEqual({ datums: { part_mode: { prefer: 'holes' }, user_selected: { A: 'F003' } } })
  })

  test('the reply mentions changed settings', async ({ page }) => {
    await row(page, 'units').getByRole('radio', { name: 'mm' }).click()
    await page.locator('.composer-input').fill('hello')
    await page.keyboard.press('Enter')
    await expect(page.locator('.msg.assistant .bubble')).toContainText('1 setting changed from the defaults.')
  })

  test('turning the plugin off hides its settings but keeps them', async ({ page }) => {
    await row(page, 'units').getByRole('radio', { name: 'mm' }).click()
    await page.getByRole('switch', { name: 'Enable GD&T' }).click()
    await expect(form(page)).toHaveCount(0)
    await expect(advanced(page)).toHaveCount(0)
    await page.getByRole('switch', { name: 'Enable GD&T' }).click()
    await expect(row(page, 'units').getByRole('radio', { name: 'mm' })).toHaveAttribute('aria-checked', 'true')
  })
})
