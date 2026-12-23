import { test, expect } from '../fixtures'
import type { Page } from '@playwright/test'

const UPLOAD = '**/api/v1/specifications/upload-spec'

async function run(page: Page, name: string, text: string) {
  await page.getByTestId('speclint-file').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) })
  await page.getByRole('button', { name: 'Run SpecLint' }).click()
}

test.describe('SpecLint terminal @speclint @regression', () => {
  test.beforeEach(async ({ authenticated, page }) => {
    void authenticated
    await page.goto('/speclint/console')
  })

  test('shows what the server really checked, and never makes the uploader the reviewer', async ({ page }) => {
    let body = ''
    await page.route(UPLOAD, (route) => {
      body = route.request().postDataBuffer()?.toString() ?? ''
      return route.fulfill({
        json: {
          id: 'spec-9',
          lint: {
            line_count: 6,
            process_node: 'N5',
            company_rules: 1,
            issues: [
              { severity: 'warning', line: 4, message: "'TBD' is still open" },
              { severity: 'error', line: 3, message: 'clock 9.5 GHz exceeds your limit' },
            ],
          },
        },
      })
    })
    await run(page, 'phy.txt', 'Supply: TBD')
    const terminal = page.getByTestId('speclint-terminal')
    await expect(terminal).toContainText('[node] N5')
    await expect(terminal).toContainText('1 company rule +')
    await expect(terminal).toContainText(/line 3: clock 9\.5 GHz[\s\S]*line 4: 'TBD'/)
    await expect(terminal).toContainText('BLOCKED. 1 error, 1 warning')
    await expect(page.getByTestId('speclint-status')).toHaveText('blocked')
    await expect(page.getByTestId('speclint-open-spec')).toHaveAttribute('href', '/specs/spec-9')
    // Nobody may review their own spec, so sending the uploader as reviewer is refused.
    expect(body).toContain('phy')
    expect(body).not.toContain('assigned_to')
    // A second press must not save the spec twice.
    await expect(page.getByRole('button', { name: 'Run SpecLint' })).toBeDisabled()
  })

  test('a chosen reviewer is sent', async ({ page }) => {
    let body = ''
    await page.route(UPLOAD, (route) => {
      body = route.request().postDataBuffer()?.toString() ?? ''
      return route.fulfill({ json: { id: 'a', lint: { issues: [] } } })
    })
    await page.getByTestId('speclint-reviewer').selectOption({ label: 'Rita Reviewer' })
    await run(page, 'ok.txt', 'x')
    await expect(page.getByTestId('speclint-status')).toHaveText('passed')
    expect(body).toContain('reviewer@tapeoutops.com')
  })

  test('terminal text stays readable in the light theme', async ({ page }) => {
    await page.evaluate(() => document.documentElement.classList.remove('dark'))
    const text = page.getByTestId('speclint-terminal').getByText(/Choose a spec/)
    await expect(text).toHaveCSS('color', 'rgb(156, 163, 175)')
  })

  test('a clean file passes', async ({ page }) => {
    await page.route(UPLOAD, (route) => route.fulfill({ json: { id: 'a', lint: { issues: [], line_count: 1, company_rules: 0 } } }))
    await run(page, 'ok.txt', 'Voltage: 0.75 V')
    await expect(page.getByTestId('speclint-status')).toHaveText('passed')
  })

  test('an unreadable file is not a pass', async ({ page }) => {
    await page.route(UPLOAD, (route) => route.fulfill({ json: { id: 'a', lint: { issues: [], unreadable: 'No text found' } } }))
    await run(page, 'scan.txt', 'x')
    await expect(page.getByTestId('speclint-status')).toHaveText('not checked')
    await expect(page.getByTestId('speclint-terminal')).toContainText('No text found')
  })

  test('an empty file is stopped before it is saved', async ({ page }) => {
    let uploads = 0
    await page.route(UPLOAD, (route) => { uploads++; return route.fulfill({ json: {} }) })
    await run(page, 'empty.txt', '')
    await expect(page.getByTestId('speclint-status')).toHaveText('not checked')
    expect(uploads).toBe(0)
  })

  test('a server refusal is shown in plain words', async ({ page }) => {
    await page.route(UPLOAD, (route) => route.fulfill({ status: 403, json: { detail: 'Only an Engineer can upload.' } }))
    await run(page, 'a.txt', 'x')
    const terminal = page.getByTestId('speclint-terminal')
    await expect(terminal).toContainText('Only an Engineer can upload.')
    await expect(terminal).not.toContainText('detail')
    await expect(page.getByTestId('speclint-status')).toHaveText('not checked')
  })
})
