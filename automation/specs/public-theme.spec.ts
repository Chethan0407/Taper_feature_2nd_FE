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

  test('a company page has the menu and a way back', async ({ authenticated, page }) => {
    void authenticated
    await page.goto('/companies/1')
    await page.getByRole('link', { name: '← Companies' }).click()
    await expect(page).toHaveURL(/\/companies$/)
  })
})
