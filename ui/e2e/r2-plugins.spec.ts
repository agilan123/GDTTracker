import { expect, test } from '@playwright/test'
import { trackErrors } from './helpers'

// R2: plugins come from ui/plugins/*.json. Loader edge cases (broken and
// duplicate manifests) are covered by unit tests in src/plugins/registry.test.ts.

test.describe('R2 plugin registry', () => {
  let errors: string[]
  test.beforeEach(async ({ page }) => {
    errors = trackErrors(page)
    await page.goto('/')
  })
  test.afterEach(() => expect(errors, 'no console or page errors').toEqual([]))

  test('the GD&T manifest loads with no errors', async ({ page }) => {
    await expect(page.locator('.plugin-name')).toHaveText(['GD&T'])
    await expect(page.locator('.plugin-desc')).toHaveText(['Generate GD&T callouts for a STEP part'])
    await expect(page.locator('.plugin-errors')).toHaveCount(0)
    await expect(page.locator('form.composer input[type=file]')).toHaveAttribute('accept', '.step,.stp')
  })

  test('switching a plugin off is remembered after a reload', async ({ page }) => {
    const toggle = page.getByRole('switch', { name: 'Enable GD&T' })
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
    await toggle.click()
    await page.reload()
    await expect(toggle).toHaveAttribute('aria-checked', 'false')
    expect(await page.evaluate(() => localStorage.getItem('gdttracker.disabledPlugins'))).toBe('["gdt"]')

    await toggle.click()
    await page.reload()
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
    expect(await page.evaluate(() => localStorage.getItem('gdttracker.disabledPlugins'))).toBe('[]')
  })

  test('an enabled plugin gets a settings section, a disabled one does not', async ({ page }) => {
    const settings = page.locator('.side-section', { has: page.getByRole('heading', { name: 'Settings' }) })
    await expect(settings.getByLabel('GD&T settings')).toBeVisible()
    await page.getByRole('switch', { name: 'Enable GD&T' }).click()
    await expect(settings).toContainText('Enable a plugin to see its settings.')
  })

  test('corrupt saved choices are ignored', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('gdttracker.disabledPlugins', '{not json'))
    await page.reload()
    await expect(page.getByRole('switch', { name: 'Enable GD&T' })).toHaveAttribute('aria-checked', 'true')
  })
})
