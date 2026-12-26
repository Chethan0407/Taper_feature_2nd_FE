import { test, expect } from '../fixtures'

test.describe('Public pages @regression', () => {
  for (const path of ['/', '/privacy', '/documentation']) {
    test(`${path} stays readable for someone who saved the light theme`, async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('theme', 'light'))
      await page.goto(path)
      await expect(page.locator('html')).toHaveClass(/dark/)
      await page.goto('/login')
      await expect(page.locator('html')).not.toHaveClass(/dark/)
    })
  }

  test('the landing page stays green for a company with its own color', async ({ authenticated, page }) => {
    void authenticated
    await page.route('**/api/v1/settings/branding/**', (route) =>
      route.fulfill({ json: { company_name: 'Blue Co', primary_color: '#3b82f6', secondary_color: '#1d4ed8' } }),
    )
    const color = () => page.evaluate(() => document.documentElement.style.getPropertyValue('--brand-primary'))
    await page.goto('/projects')
    await expect.poll(color).toBe('#3b82f6')
    const branding = page.waitForResponse('**/settings/branding/**')
    await page.goto('/')
    await branding
    await page.waitForTimeout(300)
    expect(await color()).toBe('#10b981')
  })

  test('a company page has the menu and a way back', async ({ authenticated, page }) => {
    void authenticated
    await page.goto('/companies/1')
    await page.getByRole('link', { name: '← Companies' }).click()
    await expect(page).toHaveURL(/\/companies$/)
  })
})
