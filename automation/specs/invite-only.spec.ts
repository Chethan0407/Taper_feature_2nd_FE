import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'

const NEEDED = "TapeOutOps is by invitation. Ask your company's admin to invite you."
const seats = { plan: 'pro', seat_limit: 20, features: {}, used: 2, assigned: 2, pending_invites: 0, viewers: 0, vendors: 0, deactivated: 0, available: 18, utilization: 10 }
const person = (id: number, email: string, extra = {}) => ({
  id, email, full_name: email.split('@')[0], roles: ['engineer'], role: 'engineer', role_labels: ['Engineer'], licensed: true, seat: 'paid',
  all_projects: true, eng_domains: [], projects: [], is_active: true, deactivated: false, needs_review: false, ...extra,
})
const invite = (id: number, email: string) => ({
  id, email, roles: ['owner'], role_labels: ['Organization Owner'], all_projects: true, project_ids: [], eng_domains: [], seat: 'paid',
  status: 'pending', invited_by: 'staff@tapeoutops.com', expires_at: '2099-01-02T00:00:00Z', link: `https://app.example/login?invite=x${id}`, email_sent: false,
})

async function team(page: Page) {
  const sent: { url: string; method: string; body: any }[] = []
  let kept = false
  const invites = [invite(1, 'first@waiting.com')]
  await page.route('**/api/v1/team/**', (route) => {
    const req = route.request()
    const url = new URL(req.url()).pathname.split('/team')[1]
    if (req.method() !== 'GET') sent.push({ url, method: req.method(), body: req.postDataJSON() })
    if (url === '/members') {
      return route.fulfill({ json: {
        members: [person(501, 'known@acme.com'), person(502, 'walkin@acme.com', { needs_review: !kept })],
        can_manage: true, can_manage_admins: true, seats, domains: [],
        roles: [{ value: 'engineer', label: 'Engineer', paid: true }, { value: 'viewer', label: 'Viewer', paid: false }],
      } })
    }
    if (url === '/members/502/keep') { kept = true; return route.fulfill({ json: person(502, 'walkin@acme.com') }) }
    if (url === '/companies' && req.method() === 'POST') { invites.unshift(invite(2, req.postDataJSON().email)); return route.fulfill({ json: invites[0] }) }
    if (url === '/companies') return route.fulfill({ json: { invites, refused: [{ email: 'cleaner@acme.com', when: '2026-12-26T09:00:00Z' }] } })
    if (url === '/invites' && req.method() === 'POST') return route.fulfill({ json: { ...invite(3, req.postDataJSON().email), role_labels: ['Engineer'] } })
    return route.fulfill({ json: [] })
  })
  await page.goto('/settings?section=team')
  await expect(page.getByTestId('settings-team')).toBeVisible()
  return sent
}

test.describe('Invite only @regression', () => {
  test('signing up without an invite says who to ask', async ({ loginPage, page }) => {
    await page.route('**/api/v1/auth/signup', (r) => r.fulfill({ status: 403, json: { detail: NEEDED } }))
    await loginPage.goto()
    await loginPage.openSignUp()
    await expect(page.getByTestId('signup-role-note')).toContainText('No invite yet?')
    await loginPage.fillSignup({ name: 'A Cleaner', email: 'cleaner@acme.com', password: 'ValidPass1!', confirmPassword: 'ValidPass1!' })
    await loginPage.createAccountButton().click()
    await expect(page.getByText(NEEDED)).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
  })

  test('an invite opens only the chosen projects unless all is picked', async ({ authenticated, page }) => {
    void authenticated
    const sent = await team(page)
    await page.getByRole('button', { name: 'Invite people' }).click()
    await expect(page.getByRole('button', { name: 'Only chosen projects' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('No project picked')).toBeVisible()
    await page.getByPlaceholder('name@yourcompany.com').fill('new@acme.com')
    await page.getByRole('button', { name: 'Send invite' }).click()
    await expect(page.getByLabel('Invite link')).toBeVisible()
    expect(sent.at(-1)?.body).toMatchObject({ email: 'new@acme.com', all_projects: false, project_ids: [] })
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    await page.getByRole('button', { name: 'Bulk invite' }).click()
    await page.getByRole('button', { name: 'All projects', exact: true }).click()
    await page.locator('textarea').fill('a@acme.com')
    await page.getByRole('button', { name: 'Invite all' }).click()
    await expect.poll(() => sent.at(-1)?.url).toBe('/invites/bulk')
    expect(sent.at(-1)?.body).toMatchObject({ all_projects: true })
  })

  test('admins keep people who joined without an invite', async ({ authenticated, page }) => {
    void authenticated
    const sent = await team(page)
    const review = page.getByTestId('team-review')
    await expect(review).toContainText('walkin@acme.com')
    await expect(review).not.toContainText('known@acme.com')
    await review.getByRole('button', { name: 'Keep' }).click()
    await expect(review).toBeHidden()
    expect(sent.at(-1)?.url).toBe('/members/502/keep')
  })

  test('staff open a workspace for a new company', async ({ authenticated, page }) => {
    void authenticated
    await page.setViewportSize({ width: 375, height: 800 })
    await team(page)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await page.getByRole('button', { name: 'New companies' }).click()
    const box = page.getByTestId('team-companies')
    await expect(box).toContainText('first@waiting.com')
    await expect(box).toContainText('cleaner@acme.com')
    await page.getByLabel("Who will run the new company's workspace?").fill('ceo@newchip.com')
    await page.getByRole('button', { name: 'Invite company' }).click()
    await expect(page.getByLabel('Invite link')).toHaveValue(/invite=x2/)
    await expect(box).toContainText('ceo@newchip.com')
  })
})
