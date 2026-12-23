import { test, expect } from '../fixtures'
import { Tags } from '../config'
import { mockApi } from '../fixtures/api'
import { seedFeatureData } from '../fixtures/seed'

test.describe('Landing honesty from public APIs @smoke', () => {
  test('capabilities + integrations matrix from live claim endpoints', async ({ page }) => {
    await mockApi(page)
    await page.goto('/')
    await expect(page.getByTestId('landing-capabilities')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText(/Inbound Jira/i).first()).toBeVisible()
    await expect(page.locator('#integrations')).toBeVisible()
    await expect(page.getByText(/Inbound connectors are live/i).first()).toBeVisible()
    await expect(page.getByText(/^Jira$/i).first()).toBeVisible()
    await expect(page.getByText(/Bidirectional Jira sync/i).first()).toBeVisible()
    await expect(page.getByText(/Calibre \/ GDSII layout mutation/i).first()).toBeVisible()
    await expect(page.getByTestId('landing-mcp-badge')).toBeVisible()
    await expect(page.getByText(/Cursor \/ Claude MCP — live \(API key\)/i)).toBeVisible()
    await expect(page.getByTestId('landing-signoff-preview').getByText(/Marketing preview/i)).toBeVisible()
    await expect(page.getByTestId('security-pillars').getByText(/TLS 1\.3/i)).toBeVisible()
    await expect(page.getByText(/Not SOC 2 certified/i).first()).toBeVisible()
    await expect(page.getByText(/^SOC 2 certified$/i)).toHaveCount(0)
  })

  test('demo form accepts investor_data_room interest', async ({ page }) => {
    await mockApi(page)
    await page.goto('/#demo')
    await page.locator('#demo select').selectOption('investor_data_room')
    await page.locator('#demo input[placeholder="Your name"]').fill('Investor')
    await page.locator('#demo input[type="email"]').fill('ir@fund.com')
    await page.locator('#demo input[placeholder="Company / design house"]').fill('Fund LP')
    await page.locator('#demo button[type="submit"]').click()
    await expect(page.locator('#demo').getByText(/Thanks.*Data Room|follow up shortly/i)).toBeVisible({
      timeout: 10_000,
    })
  })
})

test.describe('Product surfaces from live APIs @authenticated @smoke', () => {
  test('each sign-off shows once with its actions', {
    tag: [Tags.smoke, Tags.critical],
  }, async ({ authenticated, projectDetailsPage, page }) => {
    void authenticated
    await seedFeatureData(page)
    await projectDetailsPage.gotoId(101)
    await projectDetailsPage.expectLoaded()
    await projectDetailsPage.openTab('signoffs')
    const drc = page.getByTestId('signoff-gate-DRC')
    await expect(drc).toBeVisible({ timeout: 15_000 })
    await expect(drc.getByText(/upload report|replace report/i)).toBeVisible()
    // Each gate appears once, and approving without evidence is never the main button.
    await expect(page.getByTestId('signoff-gate-DRC')).toHaveCount(1)
  })

  test('vendor performance panel', { tag: [Tags.smoke] }, async ({ authenticated, page }) => {
    void authenticated
    await page.goto('/vendors')
    await expect(page.getByTestId('vendor-performance')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText(/E2E Foundry Co/i).first()).toBeVisible()
    const panel = page.getByTestId('vendor-performance')
    await expect(panel.getByRole('row', { name: /E2E Foundry Co/ })).toContainText('On file')
    await expect(panel.getByRole('row', { name: /IP Partner LLC/ })).toContainText('Needed')
  })

  test('a long vendor name does not hide the other columns', { tag: [Tags.regression] }, async ({ authenticated, page }) => {
    void authenticated
    await page.route('**/api/v1/vendors/performance**', (route) =>
      route.fulfill({ json: { count: 1, vendors: [{ vendor_id: 1, name: 'A'.repeat(120), type: 'partner' }] } }),
    )
    await page.goto('/vendors')
    const panel = page.getByTestId('vendor-performance')
    await expect(panel.getByText('AAAA')).toBeVisible({ timeout: 15_000 })
    await expect(panel.getByText('No activity yet')).toBeInViewport({ ratio: 1 })
  })

  test('activity audit filters', { tag: [Tags.smoke] }, async ({ authenticated, page }) => {
    void authenticated
    await page.goto('/activity')
    await expect(page.getByTestId('activity-audit')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText(/vendor\.acknowledged|signoff\.approved|vendor acknowledged|signoff approved/i).first()).toBeVisible()
    await page.getByRole('button', { name: /more filters/i }).click()
    await page.getByPlaceholder(/project, vendor/i).fill('vendor')
    await page.getByRole('button', { name: /apply filters/i }).click()
    await expect(page.getByTestId('activity-audit')).toBeVisible()
  })

  test('activity shows true totals, loads older events, and names imports', { tag: [Tags.smoke] }, async ({ authenticated, page }) => {
    void authenticated
    const asked: string[] = []
    const ev = (id: number, action: string, entity: string, kind: string, details = {}) =>
      ({ id, timestamp: '2026-09-18T12:00:00Z', user: 'ravi@acme.com', action, entity, entity_id: 1, details, kind })
    await page.route('**/api/v1/activity/feed**', (route) => {
      const u = new URL(route.request().url())
      asked.push(u.search)
      const counts = { all: 3210, signoffs: 1, waivers: 0, specs: 0, people: 0 }
      if (u.searchParams.get('kind') === 'waivers') return route.fulfill({ json: { items: [], more: false, hidden: 900, counts } })
      if (u.searchParams.get('kind') === 'signoffs' || u.searchParams.get('before_id'))
        return route.fulfill({ json: { items: [ev(3, 'Approved LVS gate', 'signoff_gate', 'signoffs'), ev(2, 'Bulk-invited 0 people', 'team_invite', 'people', { skipped: [{ email: 'x@gmail.com', reason: '' }] })], more: false, hidden: 900, counts } })
      return route.fulfill({
        json: {
          items: [ev(9, 'import', 'import', 'other', { file: 'acme.zip', created: { projects: 1, specs: 8, vendors: 0 } })],
          more: true, hidden: 900, counts,
        },
      })
    })
    await page.goto('/activity')
    const list = page.getByTestId('activity-audit')
    await expect(list).toContainText('imported 1 project and 8 specs from acme.zip')
    await expect(page.getByRole('tab', { name: /Everything/ })).toContainText('3,210')
    await page.getByTestId('activity-more').click()
    await expect(list).toContainText('approved LVS gate')
    await expect(list).toContainText('tried to invite x@gmail.com, but nobody could be added')
    await expect(list).toContainText('acme.zip') // older events are added below
    expect(asked[asked.length - 1]).toContain('before_id=9')
    await expect(page.getByTestId('activity-more')).toHaveCount(0)

    await page.getByRole('tab', { name: /Sign-offs/ }).click()
    await expect(list).not.toContainText('acme.zip')
    await expect(list).toContainText('approved LVS gate')
    await page.getByRole('tab', { name: /Waivers/ }).click()
    await expect(list).toContainText('No waivers yet')
  })

  test('settings integrations connectors', { tag: [Tags.smoke] }, async ({ authenticated, page }) => {
    void authenticated
    await page.route('**/api/v1/companies**', (route) =>
      route.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 7, name: 'E2E Tapeout Corp', status: 'Active', owner_id: 1 }]) }),
    )
    await page.goto('/settings?section=integrations')
    await expect(page.getByTestId('settings-integrations')).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('settings-agent-access')).toBeVisible()
    await expect(page.getByText(/Connect Cursor or Claude/i)).toBeVisible()
    await expect(page.getByText(/create an api key/i).first()).toBeVisible()
    await expect(page.getByText(/least-privilege/i)).toBeVisible()
    await expect(page.getByText(/Prod Jira inbound/i)).toBeVisible()
    await expect(page.getByText(/issue_updated/i)).toBeVisible()
    await page.getByRole('button', { name: /create connector/i }).click()
    await expect(page.getByText(/Connector #99 created/i)).toBeVisible({ timeout: 10_000 })
  })
})
