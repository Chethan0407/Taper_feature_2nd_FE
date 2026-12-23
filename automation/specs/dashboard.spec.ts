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

test.describe('Dashboard — real status @authenticated @regression', () => {
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString()
  const projects = [
    { id: 1, name: 'Later chip', target_tapeout_date: day(30) },
    { id: 2, name: 'Sooner chip', target_tapeout_date: day(5) },
  ]
  const gates = (...statuses: string[]) => statuses.map((status, i) => ({ id: i + 1, gate_type: ['DRC', 'LVS', 'STA'][i], status }))

  /** broken: every project call fails; partial: only the second project's details fail. */
  async function mock(page: import('@playwright/test').Page, state: { mode: 'ok' | 'broken' | 'partial' }) {
    await page.route(/\/api\/v1\/projects(\/|\?|$)/, (route) => {
      const m = route.request().url().match(/projects\/(\d+)\/(readiness|waivers)/)
      if (state.mode === 'broken' || (state.mode === 'partial' && m?.[1] === '2')) return route.fulfill({ status: 500, json: { detail: 'down' } })
      if (!m) return route.fulfill({ json: projects })
      if (m[2] === 'waivers') return route.fulfill({ json: [] })
      return route.fulfill({
        json: { is_design_frozen: true, readiness_score: 50, gates: m[1] === '2' ? gates('pass', 'fail', 'pending') : gates('pass', 'pass', 'pass') },
      })
    })
  }

  test('shows gate progress, failures and the soonest tape-out first', async ({ authenticated, page }) => {
    void authenticated
    await mock(page, { mode: 'ok' })
    await page.goto('/dashboard')
    const next = page.getByTestId('next-tapeout')
    await expect(next).toContainText('Sooner chip')
    await expect(next).toContainText('5 days')
    await expect(next).toContainText('1/3')
    await expect(next).toContainText('LVS failed')
    await expect(next.getByRole('link', { name: 'Fix failed gate' })).toHaveAttribute('href', '/projects/2?tab=signoffs')
    // The chip in the big card is not listed a second time.
    await expect(page.getByTestId('tapeout-row')).toHaveCount(1)
    await expect(page.getByTestId('tapeout-row')).toContainText('Later chip')
    await expect(page.getByTestId('tapeout-row')).toContainText('3/3')
    await expect(page.getByTestId('needs-you')).toContainText('LVS failed')
  })

  test('many gates stay readable: one arc per status, and only open gates are named', async ({ authenticated, page }) => {
    void authenticated
    const status = (i: number) => (i < 98 ? 'pass' : i < 99 ? 'fail' : 'pending')
    const many = Array.from({ length: 120 }, (_, i) => ({ id: i + 1, gate_type: `CHECK_${i + 1}`, status: status(i) }))
    await page.route(/\/api\/v1\/projects(\/|\?|$)/, (route) => {
      const url = route.request().url()
      if (/waivers/.test(url)) return route.fulfill({ json: [] })
      if (/readiness/.test(url)) return route.fulfill({ json: { is_design_frozen: true, gates: many } })
      return route.fulfill({ json: [projects[1]] })
    })
    await page.goto('/dashboard')
    const next = page.getByTestId('next-tapeout')
    await expect(next).toContainText('98/120')
    await expect(next.getByTestId('gate-arc')).toHaveCount(3)
    const list = page.getByTestId('focus-gates')
    await expect(list).toContainText('98 passed')
    await expect(list).toContainText('CHECK 99') // the failed one comes first
    await expect(list.getByRole('link', { name: '16 more' })).toBeVisible()
    await expect(list.getByRole('listitem')).toHaveCount(8)
  })

  test('a server failure is never shown as live, zero or "nothing needs you"', async ({ authenticated, page }) => {
    void authenticated
    const state: { mode: 'ok' | 'broken' | 'partial' } = { mode: 'broken' }
    await mock(page, state)
    await page.goto('/dashboard')
    await expect(page.getByTestId('dashboard-error')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('live-status')).not.toContainText('Live')
    state.mode = 'ok'
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByTestId('tapeout-row')).toHaveCount(1)
    await expect(page.getByTestId('live-status')).toContainText('Live')
  })

  test('one project failing to load is named as such', async ({ authenticated, page }) => {
    void authenticated
    await mock(page, { mode: 'partial' })
    await page.goto('/dashboard')
    await expect(page.getByTestId('next-tapeout')).toContainText("Couldn't load", { timeout: 15_000 })
    await expect(page.getByTestId('live-status')).toContainText("didn't load")
  })

  test('fits a phone screen', async ({ authenticated, page }) => {
    void authenticated
    await mock(page, { mode: 'ok' })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/dashboard')
    await expect(page.getByTestId('tapeout-row')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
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
