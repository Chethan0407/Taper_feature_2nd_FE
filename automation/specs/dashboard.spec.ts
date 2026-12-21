import { test, expect } from '../fixtures'
import { Tags } from '../config'
import { seedFeatureData } from '../fixtures/seed'

test.describe('Dashboard — user entry @authenticated', () => {
  test('loads greeting and live status', async ({ authenticated, dashboardPage }) => {
    void authenticated
    await dashboardPage.goto()
    await dashboardPage.expectLoaded()
    await expect(dashboardPage.liveStatus()).toBeVisible()
    await expect(dashboardPage.liveStatus()).toContainText(/live|connecting|retrying/i, { timeout: 15_000 })
  })

  test('shows tape-outs or the first-project empty state', async ({ authenticated, dashboardPage }) => {
    void authenticated
    await dashboardPage.goto()
    await dashboardPage.expectLoaded()
    await dashboardPage.expectContent()
  })

  test('with projects, shows Needs you and Activity', async ({ authenticated, dashboardPage }) => {
    void authenticated
    await dashboardPage.goto()
    await dashboardPage.expectLoaded()
    await dashboardPage.expectContent()
    if (await dashboardPage.tapeouts().isVisible()) {
      await expect(dashboardPage.needsYou()).toBeVisible()
      await expect(dashboardPage.activity()).toBeVisible()
    }
  })

  test('admin_required notice can appear and dismiss', async ({ authenticated, dashboardPage, page }) => {
    void authenticated
    await page.goto('/dashboard?notice=admin_required')
    const notice = dashboardPage.adminNotice()
    if (await notice.isVisible().catch(() => false)) {
      await dashboardPage.dismissNotice().click()
      await expect(page).toHaveURL(/\/dashboard$/)
    }
  })

  test('sidebar nav from dashboard to projects', async ({ authenticated, dashboardPage, page }) => {
    void authenticated
    await dashboardPage.goto()
    await dashboardPage.expectLoaded()
    await dashboardPage.sidebar.goTo(/^Projects$/i)
    await expect(page).toHaveURL(/\/projects/)
  })

  test('sidebar Stats link reaches /stats', async ({ authenticated, dashboardPage, page }) => {
    void authenticated
    await dashboardPage.goto()
    await dashboardPage.expectLoaded()
    await dashboardPage.sidebar.goTo(/^Stats$/i)
    await expect(page).toHaveURL(/\/stats/)
  })
})

test.describe('Stats — live metrics @authenticated @regression', () => {
  test('loads Stats page with KPIs', { tag: [Tags.regression] }, async ({ authenticated, statsPage }) => {
    void authenticated
    await statsPage.goto()
    await statsPage.expectLoaded()
    await statsPage.expectKpis()
  })

  test('shows live badge and KPI values from dashboard API', {
    tag: [Tags.regression],
  }, async ({ authenticated, statsPage, page }) => {
    void authenticated
    await statsPage.goto()
    await statsPage.expectLoaded()
    await expect(page.getByText(/live program metrics/i).first()).toBeVisible()
    await expect(statsPage.approvedKpi()).toContainText('1', { timeout: 15_000 })
    await expect(page.getByText(/100\s*%/).first()).toBeVisible()
  })

  test('browse specs filters and matching table render', {
    tag: [Tags.regression],
  }, async ({ authenticated, statsPage, page }) => {
    void authenticated
    await statsPage.goto()
    await statsPage.expectLoaded()
    await statsPage.expectBrowseAndTable()
    await expect(page.getByRole('button', { name: /^TSMC$/i }).first()).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('button', { name: /^Calibre$/i }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /^DRC$/i }).first()).toBeVisible()
  })

  test('platform filter selects and can clear', {
    tag: [Tags.regression],
  }, async ({ authenticated, statsPage, page }) => {
    void authenticated
    await statsPage.goto()
    await statsPage.expectLoaded()
    await page.getByRole('button', { name: /^TSMC$/i }).first().click()
    await expect(statsPage.clearFilters()).toBeVisible({ timeout: 10_000 })
    await statsPage.clearFilters().click()
    await expect(statsPage.clearFilters()).toHaveCount(0)
  })

  test('Approved KPI toggles status filter', {
    tag: [Tags.regression],
  }, async ({ authenticated, statsPage }) => {
    void authenticated
    await statsPage.goto()
    await statsPage.expectLoaded()
    await statsPage.approvedKpi().click()
    await expect(statsPage.clearFilters()).toBeVisible({ timeout: 10_000 })
  })

  test('Open Projects CTA navigates', {
    tag: [Tags.regression],
  }, async ({ authenticated, statsPage, page }) => {
    void authenticated
    await statsPage.goto()
    await statsPage.expectLoaded()
    await statsPage.openProjects().click()
    await expect(page).toHaveURL(/\/projects/)
  })

  test('Run SpecLint CTA navigates', {
    tag: [Tags.regression],
  }, async ({ authenticated, statsPage, page }) => {
    void authenticated
    await statsPage.goto()
    await statsPage.expectLoaded()
    await statsPage.runSpecLint().click()
    await expect(page).toHaveURL(/\/speclint/)
  })

  test('quick link SpecLint navigates', {
    tag: [Tags.regression],
  }, async ({ authenticated, statsPage, page }) => {
    void authenticated
    await statsPage.goto()
    await statsPage.expectLoaded()
    await statsPage.quickLink(/speclint/i).click()
    await expect(page).toHaveURL(/\/speclint/)
  })

  test('View all specs navigates to /specs', {
    tag: [Tags.regression],
  }, async ({ authenticated, statsPage, page }) => {
    void authenticated
    await statsPage.goto()
    await statsPage.expectLoaded()
    await statsPage.viewAllSpecs().click()
    await expect(page).toHaveURL(/\/specs/)
  })

  test('matching specs show seeded name when feature data present', {
    tag: [Tags.regression],
  }, async ({ authenticated, statsPage, page }) => {
    void authenticated
    await seedFeatureData(page)
    await statsPage.goto()
    await statsPage.expectLoaded()
    await expect(page.getByText(/E2E Spec Alpha/i).first()).toBeVisible({ timeout: 15_000 })
  })
})
