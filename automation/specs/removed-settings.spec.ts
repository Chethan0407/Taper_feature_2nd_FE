import { test, expect } from '../fixtures'

/**
 * Guards for UI we intentionally removed:
 * - Appearance section on Settings (the header has the light/dark switch)
 * - Old primary/secondary Color Scheme pickers + preview (brand colours sit under Custom colors)
 */
test.describe('Removed settings surfaces @regression @critical', () => {
  test('settings has no Appearance / Light / Dark / System controls', async ({
    authenticated,
    settingsPage,
    page,
  }) => {
    void authenticated
    await settingsPage.goto()
    await settingsPage.expectLoaded()
    await settingsPage.expectThemeControlsRemoved()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await expect(page.getByText(/light, dark, or match your device/i)).toHaveCount(0)
  })

  test('header profile menu has no Appearance link', async ({
    authenticated,
    settingsPage,
    page,
  }) => {
    void authenticated
    await settingsPage.goto()
    await settingsPage.expectLoaded()

    const profileTrigger = page.getByText(/chethan|profile|gopal/i).last()
    if (await profileTrigger.isVisible().catch(() => false)) {
      await profileTrigger.click()
    }
    await expect(page.getByRole('link', { name: /^appearance$/i })).toHaveCount(0)
  })

  test('saved light theme survives a reload; dark is the default', async ({
    authenticated,
    settingsPage,
    page,
  }) => {
    void authenticated
    await settingsPage.goto()
    await settingsPage.expectLoaded()
    await expect(page.locator('html')).toHaveClass(/dark/)

    await page.evaluate(() => localStorage.setItem('theme', 'light'))
    await page.reload()
    await settingsPage.expectLoaded()

    await expect(page.locator('html')).not.toHaveClass(/dark/)
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('light')
  })

  test('settings keeps brand colours under Custom colors, with no old colour scheme UI', async ({
    authenticated,
    settingsPage,
    page,
  }) => {
    void authenticated
    await page.goto('/settings?section=branding')
    await settingsPage.expectColorSchemeRemoved()
    await expect(settingsPage.brandColorInputs()).toHaveCount(2)
    await expect(settingsPage.brandColorInputs().first()).toBeHidden()
    await page.getByText('Custom colors').click()
    await expect(settingsPage.brandColorInputs().first()).toBeVisible()
  })

  test('branding page has no Color Scheme / preview / color inputs', async ({
    authenticated,
    brandingPage,
  }) => {
    void authenticated
    await brandingPage.goto()
    await brandingPage.expectLoaded()
    await brandingPage.expectUploadControlVisible()
    await brandingPage.expectColorSchemeRemoved()
    await expect(brandingPage.page.getByText(/company logo|upload logo|company information/i).first()).toBeVisible()
  })

  test('deep-link ?section=appearance still loads settings without theme UI', async ({
    authenticated,
    settingsPage,
    page,
  }) => {
    void authenticated
    await page.goto('/settings?section=appearance')
    await settingsPage.expectLoaded()
    await settingsPage.expectThemeControlsRemoved()
    await expect(page.locator('html')).toHaveClass(/dark/)
  })
})
