import type { Page } from '@playwright/test'
import { test, expect } from '../fixtures'
import { seedFeatureData } from '../fixtures/seed'

/** A customer's first admin: no company exists until they name it. */
async function noCompanyYet(page: Page) {
  const companies: Array<Record<string, unknown>> = []
  const calls: string[] = []
  await page.route(/\/api\/v1\/companies(\?|$)/, async (route) => {
    if (route.request().method() === 'POST') {
      const made = { id: 7, status: 'Active', ...route.request().postDataJSON() }
      companies.push(made)
      calls.push(`company ${made.name}`)
      return route.fulfill({ json: made })
    }
    return route.fulfill({ json: companies })
  })
  await page.route('**/api/v1/projects/sample-project', (route) => {
    calls.push('sample')
    return route.fulfill({ json: { project_id: 101, name: 'Demo', created: true } })
  })
  return calls
}

test.describe('First admin of a new company @authenticated', () => {
  test('new project: asks the company name once, then opens the form', async ({ authenticated, page }) => {
    void authenticated
    await seedFeatureData(page)
    const calls = await noCompanyYet(page)
    await page.goto('/projects')
    const dialog = page.getByTestId('company-name-dialog')
    const open = page.getByRole('button', { name: '+ New Project' })
    await open.click()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByPlaceholder('Enter project name')).toHaveCount(0)

    await open.click()
    await dialog.getByLabel('Company name').fill('NewChip')
    await dialog.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByPlaceholder('Enter project name')).toBeVisible()
    await expect(page.locator('select').filter({ hasText: 'NewChip' })).toBeHidden() // one company: nothing to pick
    await page.getByPlaceholder('Enter project name').fill('Falcon')
    for (const id of ['foundry', 'eda', 'type']) await page.locator(`#project-${id}`).selectOption({ index: 1 })
    const sent = page.waitForRequest((r) => r.method() === 'POST' && /\/projects\/?$/.test(new URL(r.url()).pathname))
    await page.getByRole('button', { name: 'Create Project' }).click()
    expect((await sent).postDataJSON()).toMatchObject({ name: 'Falcon', company_id: 7 })
    expect(calls).toEqual(['company NewChip'])
  })

  test('sample project works the same way', async ({ authenticated, page }) => {
    void authenticated
    await seedFeatureData(page)
    const calls = await noCompanyYet(page)
    await page.goto('/projects')
    await page.getByTestId('try-sample-project').click()
    const dialog = page.getByTestId('company-name-dialog')
    await dialog.getByLabel('Company name').fill('NewChip')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/projects\/101/)
    expect(calls).toEqual(['company NewChip', 'sample'])
  })
})
