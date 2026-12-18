import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { trackErrors } from './helpers'

// R3: settings form generated from the plugin's settings_schema. For GD&T
// that is Carter's contracts/profile.schema.json (C2).

const form = (page: Page) => page.getByLabel('GD&T settings')
const row = (page: Page, path: string) => page.locator(`.set-row[data-path="${path}"]`)
const advanced = (page: Page) => page.getByRole('switch', { name: 'Show advanced settings' })
const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('gdttracker.overrides') ?? '{}'))
const setup = (page: Page) => row(page, 'datums.setup').getByRole('combobox')

test.describe('R3 settings form', () => {
  let errors: string[]
  test.beforeEach(async ({ page }) => {
    errors = trackErrors(page)
    await page.goto('/')
  })
  test.afterEach(() => expect(errors, 'no console or page errors').toEqual([]))

  test('shows key settings by default and hides advanced ones', async ({ page }) => {
    await expect(form(page)).toBeVisible()
    await expect(form(page).locator('.set-row')).toHaveCount(11)
    await expect(row(page, 'inspection.cmm')).toBeVisible()
    await expect(row(page, 'datums.setup')).toBeVisible()
    await expect(row(page, 'holes.position')).toBeVisible()
    await expect(row(page, 'holes.zone_shape')).toHaveCount(0)
    await expect(row(page, 'dimensions.tables.title_block.one_place')).toHaveCount(0)
    await expect(form(page).getByText('General size tolerances')).toHaveCount(0)
  })

  test('advanced mode shows everything and is remembered', async ({ page }) => {
    await advanced(page).click()
    await expect(form(page).locator('.set-row')).toHaveCount(85)
    await expect(row(page, 'dimensions.tables.title_block.one_place')).toBeVisible()
    await expect(row(page, 'general.warnings.tight_tolerance')).toBeVisible()
    await page.reload()
    await expect(advanced(page)).toHaveAttribute('aria-checked', 'true')
    await expect(row(page, 'holes.zone_shape')).toBeVisible()
  })

  test('controls match the schema: switch, dropdown, number with unit, text', async ({ page }) => {
    await expect(row(page, 'inspection.cmm').getByRole('switch')).toHaveAttribute('aria-checked', 'true')
    await expect(setup(page)).toHaveValue('automatic')
    await expect(row(page, 'dimensions.decimal_places').getByRole('textbox')).toHaveValue('3')
    await expect(row(page, 'holes.position').locator('.set-unit')).toHaveText('in')
    await expect(row(page, 'holes.position').getByRole('textbox')).toHaveValue('0.01')
    await expect(row(page, 'dimensions.fits.locating').getByRole('textbox')).toHaveValue('')
  })

  test('a change shows a dot and a count, and saves only the changed value', async ({ page }) => {
    await setup(page).selectOption('identify')
    await row(page, 'dimensions.decimal_places').getByRole('textbox').fill('2')
    await expect(form(page)).toContainText('2 changed')
    await expect(row(page, 'datums.setup').getByRole('button', { name: 'Reset Datum setup' })).toBeVisible()
    expect(await saved(page)).toEqual({ gdt: { datums: { setup: 'identify' }, dimensions: { decimal_places: 2 } } })
  })

  test('the overrides survive a reload', async ({ page }) => {
    await row(page, 'inspection.cmm').getByRole('switch').click()
    await page.reload()
    await expect(row(page, 'inspection.cmm').getByRole('switch')).toHaveAttribute('aria-checked', 'false')
    await expect(form(page)).toContainText('1 changed')
  })

  test('clicking the dot resets one setting; Reset clears them all', async ({ page }) => {
    await setup(page).selectOption('manual')
    await row(page, 'inspection.cmm').getByRole('switch').click()
    await row(page, 'datums.setup').getByRole('button', { name: 'Reset Datum setup' }).click()
    await expect(setup(page)).toHaveValue('automatic')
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
    const input = row(page, 'holes.position').getByRole('textbox')
    await input.fill('')
    await expect(input).toHaveValue('')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(await saved(page)).toEqual({})
    await input.fill('0.005')
    await expect(form(page)).toContainText('1 changed')
  })

  test('a number with no default can be emptied again ("not set")', async ({ page }) => {
    const input = row(page, 'general.profile_tolerance').getByRole('textbox')
    await expect(input).toHaveAttribute('placeholder', '—')
    await input.fill('0.005')
    await expect(form(page)).toContainText('1 changed')
    await input.fill('')
    await expect(input).not.toHaveAttribute('aria-invalid', 'true')
    await expect(form(page)).not.toContainText('changed')
    expect(await saved(page)).toEqual({})
  })

  test('advanced mode shows exactly what will be sent', async ({ page }) => {
    await row(page, 'datums.user_selected.A').getByRole('textbox').fill('F003')
    await advanced(page).click()
    await row(page, 'datums.selection.prefer').getByRole('radio', { name: 'Holes' }).click()
    await page.getByText('Sent to the plugin').click()
    const sent = JSON.parse((await page.locator('.settings-json pre').textContent())!)
    expect(sent).toEqual({ datums: { selection: { prefer: 'holes' }, user_selected: { A: 'F003' } } })
  })

  test('the reply mentions changed settings', async ({ page }) => {
    await setup(page).selectOption('identify')
    await page.locator('.composer-input').fill('hello')
    await page.keyboard.press('Enter')
    await expect(page.locator('.msg.assistant .bubble')).toContainText('1 setting changed from the defaults.')
  })

  test('turning the plugin off hides its settings but keeps them', async ({ page }) => {
    await setup(page).selectOption('identify')
    await page.getByRole('switch', { name: 'Enable GD&T' }).click()
    await expect(form(page)).toHaveCount(0)
    await expect(advanced(page)).toHaveCount(0)
    await page.getByRole('switch', { name: 'Enable GD&T' }).click()
    await expect(setup(page)).toHaveValue('identify')
  })
})

test.describe('R3 with Carter’s profile schema', () => {
  let errors: string[]
  test.beforeEach(async ({ page }) => {
    errors = trackErrors(page)
    await page.goto('/')
    await advanced(page).click()
  })
  test.afterEach(() => expect(errors, 'no console or page errors').toEqual([]))

  test('long options use a dropdown, so they never overlap the label', async ({ page }) => {
    const r = row(page, 'datums.manual.A.characteristic')
    await expect(r.getByRole('combobox')).toBeVisible()
    await expect(r.getByRole('radio')).toHaveCount(0)
    const [label, control] = await Promise.all([r.locator('.set-label').boundingBox(), r.getByRole('combobox').boundingBox()])
    expect(label!.x + label!.width).toBeLessThanOrEqual(control!.x)
    // Short ones stay buttons
    await expect(row(page, 'holes.clearance.material_condition').getByRole('radio')).toHaveCount(3)
  })

  test('a dropdown with no default says "Not set" instead of looking chosen', async ({ page }) => {
    const select = row(page, 'dimensions.tables.linear_class').getByRole('combobox')
    await expect(select).toHaveValue('')
    await expect(select.locator('option:checked')).toHaveText('Not set')
    await select.selectOption('m')
    await expect(form(page)).toContainText('1 changed')
    await select.selectOption('')
    await expect(form(page)).not.toContainText('changed')
  })

  test('empty JSON settings are blank, not "null"', async ({ page }) => {
    const box = row(page, 'dimensions.tables.linear').locator('textarea')
    await expect(box).toHaveValue('')
    await expect(box).toHaveAttribute('placeholder', 'Not set')
  })

  test('lengths show the profile’s unit, not "in/mm"', async ({ page }) => {
    await expect(form(page)).not.toContainText('in/mm')
    await expect(row(page, 'datums.assembly.contact_tolerance').locator('.set-unit')).toHaveText('in')
    await expect(row(page, 'general.warnings.tight_angle').locator('.set-unit')).toHaveText('°')
  })

  test('zero tolerance: allowed at MMC, a plain message at RFS', async ({ page }) => {
    await row(page, 'holes.clearance.value').getByRole('textbox').fill('0')
    await expect(row(page, 'holes.clearance.value').getByRole('alert')).toHaveCount(0)
    await row(page, 'holes.clearance.material_condition').getByRole('radio', { name: 'RFS' }).click()
    await expect(row(page, 'holes.clearance.value').getByRole('alert')).toHaveText('Must be more than 0')
    await expect(form(page)).not.toContainText('must match')
  })

  test('a modifier a control can’t take says what is allowed', async ({ page }) => {
    await row(page, 'datums.manual.A.characteristic').getByRole('combobox').selectOption('flatness')
    await row(page, 'datums.manual.A.material_condition').getByRole('radio', { name: 'MMC' }).click()
    await expect(row(page, 'datums.manual.A.material_condition').getByRole('alert')).toHaveText('Must be RFS here')
  })
})

test('settings saved under old names are dropped, the rest kept', async ({ page }) => {
  const errors = trackErrors(page)
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1')
      localStorage.setItem('gdttracker.overrides', JSON.stringify({ gdt: { units: 'mm', rules: { fits: { locating: 'H7/h6' } }, inspection: { cmm: false } } }))
    }
  })
  await page.goto('/')
  await expect(form(page)).toContainText('1 changed')
  await expect(row(page, 'inspection.cmm').getByRole('switch')).toHaveAttribute('aria-checked', 'false')
  expect(await saved(page)).toEqual({ gdt: { inspection: { cmm: false } } })
  expect(errors).toEqual([])
})
