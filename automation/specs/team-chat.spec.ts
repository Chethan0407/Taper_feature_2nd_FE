import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'

/** Minimal fake of /api/v1/chat so the dock can be exercised without a backend. */
async function mockChat(page: Page) {
  const msgs: Array<Record<string, unknown>> = []
  let id = 0
  await page.route('**/api/v1/chat/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    const ok = (body: unknown, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (path.endsWith('/contacts')) {
      return ok({ contacts: [{ id: 42, name: 'Priya Raman', email: 'priya@example.com', online: true, unread: 0, last_message: null }] })
    }
    if (path.endsWith('/poll')) return ok({ latest_id: id, messages: [], unread: {}, unread_total: 0, online: [42], seen: {} })
    if (/\/with\/42\/read$/.test(path)) return ok({ marked: 0 })
    if (/\/with\/42$/.test(path) && req.method() === 'POST') {
      const body = (req.postDataJSON() as { body: string }).body
      const m = { id: ++id, sender_id: 1, recipient_id: 42, body, created_at: new Date().toISOString(), read_at: null, mine: true }
      msgs.push(m)
      return ok(m, 201)
    }
    if (/\/with\/42$/.test(path)) return ok({ messages: msgs, online: true })
    return ok({ detail: 'not mocked' }, 404)
  })
}

test.describe('Team chat dock @authenticated', () => {
  test('open a teammate and send a message', async ({ authenticated, page }) => {
    void authenticated
    await mockChat(page)
    await page.goto('/dashboard')
    await page.getByTestId('chat-launcher').click()
    await page.getByTestId('chat-contact-42').click()
    const win = page.getByTestId('chat-window-42')
    await expect(win).toBeVisible()
    await page.getByTestId('chat-input-42').fill('DRC deck is up')
    await page.keyboard.press('Enter')
    await expect(win.getByTestId('chat-message')).toHaveText('DRC deck is up')
    await page.getByTestId('chat-close-42').click()
    await expect(win).toHaveCount(0)
  })
})
