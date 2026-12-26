import { test, expect } from '../fixtures'
import { ENGINEER_USER } from '../fixtures/api'
import { seedFeatureData } from '../fixtures/seed'

/**
 * Roles / permissions — superuser vs engineer.
 * System Usage nav + route require profile.is_superuser === true (no DEV bypass).
 */
test.describe('Roles & permissions @roles @regression', () => {
  test('superuser can open System Usage', { tag: ['@roles', '@regression'] }, async ({
    authenticated,
    adminUsagePage,
    dashboardPage,
    page,
  }) => {
    void authenticated
    await dashboardPage.goto()
    await dashboardPage.expectLoaded()
    await dashboardPage.sidebar.goTo(/system usage/i)
    await expect(page).toHaveURL(/\/admin\/usage/)
    await adminUsagePage.expectLoaded()
    await expect(page.getByText(/development mode/i)).toHaveCount(0)
  })

  test('engineer still reaches core product pages', { tag: ['@roles', '@regression'] }, async ({
    authenticatedEngineer,
    dashboardPage,
    projectsPage,
    specsPage,
    page,
  }) => {
    void authenticatedEngineer
    await dashboardPage.goto()
    await dashboardPage.expectLoaded()
    await expect(
      page.getByText(/E2E Engineer|engineer@tapeoutops\.com/i).first(),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      page.locator('nav').getByRole('link', { name: /system usage/i, includeHidden: true }),
    ).toHaveCount(0)

    await projectsPage.goto()
    await projectsPage.expectLoaded()
    await specsPage.goto()
    await specsPage.expectLoaded()
  })

  test('engineer is redirected away from /admin/usage', { tag: ['@roles', '@regression'] }, async ({
    authenticatedEngineer,
    page,
    dashboardPage,
  }) => {
    void authenticatedEngineer
    await dashboardPage.goto()
    await dashboardPage.expectLoaded()

    await page.goto('/admin/usage')
    await page.waitForURL(/\/dashboard/, { timeout: 15_000 })
    await expect(page).toHaveURL(/\/dashboard/)
    const notice = page.getByText(/system usage is superuser-only|system usage is admin-only/i)
    await expect(notice).toBeVisible({ timeout: 10_000 })
  })

  test('vendor buttons only show to people who manage vendors', { tag: ['@roles', '@regression'] }, async ({
    authenticatedEngineer,
    vendorsPage,
    page,
  }) => {
    void authenticatedEngineer
    await seedFeatureData(page)
    let configure = false
    await page.route(/\/api\/v1\/(auth\/)?me$/, (route) =>
      route.fulfill({ json: { ...ENGINEER_USER, permissions: { can_edit: true, perms: { configure } } } }))

    await vendorsPage.goto()
    await expect(page.getByText(/E2E Foundry Co/i).first()).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('button', { name: 'Add Vendor' })).toHaveCount(0)
    await page.getByText(/E2E Foundry Co/i).first().click()
    const preview = page.getByTestId('vendor-preview-modal')
    await expect(preview.getByRole('button', { name: 'Close', exact: true })).toBeVisible()
    await expect(preview.getByRole('button', { name: /edit vendor|^delete$|link spec/i })).toHaveCount(0)
    await expect(preview.getByText('+ Upload NDA')).toHaveCount(0)

    configure = true
    await page.reload()
    await expect(page.getByRole('button', { name: 'Add Vendor' })).toBeVisible({ timeout: 15_000 })
  })
})
