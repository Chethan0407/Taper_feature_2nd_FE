import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { seedFeatureData } from '../fixtures/seed'

/** A small fake of /api/v1/comments that remembers what was written. */
async function mockComments(page: Page) {
  const rows: Array<Record<string, any>> = [
    { id: 1, content: 'Is the PLL block final? @asha.k please check', author_id: 42, author_name: 'Priya Raman', user_email: 'priya@tapeoutops.com', created_at: new Date(Date.now() - 3_600_000).toISOString(), updated_at: null },
  ]
  const sent: Array<Record<string, any>> = []
  const seen = new Set<string>()
  await page.route('**/api/v1/chat/contacts', (route) =>
    route.fulfill({ json: { contacts: [
      { id: 42, name: 'Priya Raman', email: 'priya@tapeoutops.com', same_company: true, online: true, unread: 0, last_message: null },
      { id: 43, name: 'Asha Kumar', email: 'asha.k@tapeoutops.com', same_company: true, online: false, unread: 0, last_message: null },
      { id: 44, name: 'Asha Outsider', email: 'asha@rival.com', same_company: false, online: false, unread: 0, last_message: null },
    ] } }))
  await page.route(/\/api\/v1\/comments(\/|\?|$)/, async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.pathname.endsWith('/counts')) {
      return route.fulfill({ json: Object.fromEntries(url.searchParams.getAll('entity_id').map((id) => [id, rows.length])) })
    }
    const id = Number(url.pathname.split('/').filter(Boolean).pop())
    if (req.method() === 'POST') {
      const body = req.postDataJSON()
      sent.push(body)
      const made = { id: 100 + sent.length, content: body.content, author_id: 1, author_name: 'E2E', user_email: 'me@tapeoutops.com', created_at: new Date().toISOString(), updated_at: null, change_seconds_left: 60, not_alerted: body.content.includes('@asha.k') ? ['Asha Kumar'] : [] }
      rows.push(made)
      return route.fulfill({ json: made })
    }
    if (req.method() === 'DELETE') {
      rows.splice(rows.findIndex((r) => r.id === id), 1)
      return route.fulfill({ json: true })
    }
    if (req.method() === 'PUT') {
      const row = rows.find((r) => r.id === id)!
      Object.assign(row, { content: req.postDataJSON().content, updated_at: new Date().toISOString() })
      return route.fulfill({ json: row })
    }
    seen.add(`${url.searchParams.get('entity_type')}:${url.searchParams.get('entity_id')}`)
    return route.fulfill({ json: rows })
  })
  return { sent, seen }
}

test.describe('Comments @authenticated', () => {
  test('project: mention a teammate, edit and delete my comment', async ({ authenticated, page }) => {
    void authenticated
    await seedFeatureData(page)
    const { sent } = await mockComments(page)
    await page.goto('/projects/101')
    const tab = page.getByTestId('project-tab-comments')
    await expect(tab).toContainText('1')
    await tab.click()
    const list = page.getByTestId('comment')
    await expect(list).toHaveCount(1)
    await expect(list.first()).toContainText('@Asha Kumar please check')
    await expect(list.first().getByRole('button', { name: 'Delete' })).toHaveCount(0) // not mine

    const input = page.getByTestId('comment-input')
    await input.pressSequentially('Yes, @ash')
    await expect(page.getByTestId('mention-list').getByRole('option')).toHaveText([/Asha Kumar/]) // nobody from another company
    await input.press('Enter')
    await expect(input).toHaveValue('Yes, @asha.k ')
    await input.pressSequentially('it is final')
    await page.getByRole('button', { name: 'Comment', exact: true }).click()
    await expect(list).toHaveCount(2)
    expect(sent[0]).toEqual({ entity_type: 'project', entity_id: 101, content: 'Yes, @asha.k it is final' })
    await expect(page.getByRole('status').filter({ hasText: 'Asha Kumar' })).toContainText("can't open this project")
    await expect(input).toHaveValue('')
    await expect(tab).toContainText('2')

    const mine = list.nth(1)
    await mine.getByRole('button', { name: 'Edit' }).click()
    await mine.getByLabel('Edit comment').fill('Final as of today')
    await mine.getByRole('button', { name: 'Save' }).click()
    await expect(mine).toContainText('Final as of today')
    await expect(mine).toContainText('edited')
    await mine.getByRole('button', { name: 'Delete' }).click()
    await expect(list).toHaveCount(2) // asks first
    await mine.getByRole('button', { name: 'Delete' }).click()
    await expect(list).toHaveCount(1)
  })

  test('a comment can be edited or deleted for 60 seconds only', async ({ authenticated, page }) => {
    void authenticated
    await seedFeatureData(page)
    await mockComments(page)
    await page.clock.install()
    await page.goto('/projects/101?tab=comments')
    await page.getByTestId('comment-input').fill('Oops')
    await page.getByRole('button', { name: 'Comment', exact: true }).click()
    const mine = page.getByTestId('comment').nth(1)
    await expect(mine.getByRole('button', { name: /^Delete/ })).toBeVisible()
    // Offline from here: the minute still runs out.
    await page.route(/\/api\/v1\/comments\/\?/, (route) => route.abort())
    await page.clock.runFor(40_000)
    await expect(mine.getByRole('button', { name: 'Delete' })).toBeVisible()
    await page.clock.runFor(25_000)
    await expect(mine.getByRole('button', { name: /^Delete/ })).toHaveCount(0)
    await expect(mine.getByRole('button', { name: 'Edit' })).toHaveCount(0)
    await expect(mine).toContainText('Oops')
  })

  test('checklist: opens from its row and from an alert', async ({ authenticated, page }) => {
    void authenticated
    await seedFeatureData(page)
    const { seen } = await mockComments(page)
    await page.goto('/checklists')
    await page.getByTestId('checklist-comments').first().click()
    const dialog = page.getByTestId('comments-dialog')
    await expect(dialog.getByTestId('comment')).toHaveCount(1)
    await expect(page).toHaveURL(/comments=77/)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)

    await page.route('**/api/v1/notifications**', (route) =>
      route.fulfill({ json: [{ id: 5, type: 'mention', entity_type: 'checklist', entity_id: 77, link: '/checklists?comments=77', message: 'Priya Raman mentioned you in DRC', is_read: false, created_at: new Date().toISOString() }] }))
    await page.goto('/dashboard')
    await page.getByRole('button', { name: 'Notifications' }).click()
    await page.getByText('Priya Raman mentioned you in DRC').click()
    await expect(dialog.getByTestId('comment')).toHaveCount(1)
    expect([...seen]).toEqual(['checklist:77'])
  })

  test('spec: comments are on the spec page', async ({ authenticated, page }) => {
    void authenticated
    await seedFeatureData(page)
    const { seen } = await mockComments(page)
    await page.route('**/api/v1/specifications/spec-uuid-1', (route) =>
      route.fulfill({ json: { id: 'spec-uuid-1', name: 'PLL spec', file_name: 'pll.pdf', status: 'Pending', uploaded_by: 'priya@tapeoutops.com', uploaded_on: '2026-01-24T00:00:00Z' } }))
    await page.goto('/specs/spec-uuid-1#comments')
    await expect(page.getByTestId('comment')).toHaveCount(1)
    await expect(page.getByTestId('comment-input')).toBeInViewport()
    // The top bar starts where the menu ends, not under it.
    const header = await page.locator('header').first().boundingBox()
    expect(header!.x).toBe(256)
    expect([...seen]).toEqual(['spec:spec-uuid-1'])
  })
})

test('after linking specs, the project opens on Specs and checklists', async ({ authenticated, page }) => {
  void authenticated
  await seedFeatureData(page)
  await page.goto('/specs?projectId=101&projectName=E2E')
  await page.locator('tbody input[type="checkbox"]').first().check()
  await page.getByRole('button', { name: /Spec\(s\) to Project|^Link|^Add .*to/i }).first().click()
  await page.getByRole('button', { name: /^(Add|Link) to Project$/ }).click()
  await expect(page).toHaveURL(/\/projects\/101\?tab=specs/, { timeout: 15_000 })
  await expect(page.getByTestId('project-tab-specs')).toHaveAttribute('aria-current', 'page')
})
