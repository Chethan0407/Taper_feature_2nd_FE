import { test, expect } from '../fixtures'
import { Tags } from '../config'
import { IMPORT_MESSY } from '../fixtures/api'

test.describe('Admin data transfer on Settings @regression @roles', () => {
  test('admin/superuser sees Data export & import on Settings', {
    tag: [Tags.regression, Tags.roles, Tags.critical],
  }, async ({ authenticated, settingsPage, page }) => {
    void authenticated
    await settingsPage.gotoData()

    const section = page.getByTestId('settings-export-section')
    await expect(section).toBeVisible({ timeout: 15_000 })
    await expect(page.getByTestId('download-complete-zip')).toBeVisible()
    await expect(page.getByTestId('download-import-template')).toBeVisible()
    await expect(page.getByTestId('import-file-input')).toBeAttached()
    await expect(page.getByTestId('admin-exports-menu')).toBeVisible()
  })

  test('Download all data ZIP works from Settings', {
    tag: [Tags.regression, Tags.critical],
  }, async ({ authenticated, settingsPage, page }) => {
    void authenticated
    await settingsPage.gotoData()
    await expect(page.getByTestId('settings-export-section')).toBeVisible({ timeout: 15_000 })

    const downloadPromise = page.waitForEvent('download', { timeout: 15_000 })
    await page.getByTestId('download-complete-zip').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/complete-export\.zip|tapeoutops-complete/i)
  })

  test('Get import template works from Settings', {
    tag: [Tags.regression],
  }, async ({ authenticated, settingsPage, page }) => {
    void authenticated
    await settingsPage.gotoData()
    const downloadPromise = page.waitForEvent('download', { timeout: 15_000 })
    await page.getByTestId('download-import-template').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/import-template\.xlsx/i)
  })

  test('per-table Export users CSV from Settings', {
    tag: [Tags.regression],
  }, async ({ authenticated, settingsPage, page }) => {
    void authenticated
    await settingsPage.gotoData()
    const exportMenu = page.getByTestId('admin-exports-menu')
    await expect(exportMenu).toBeVisible({ timeout: 15_000 })
    await exportMenu.getByRole('button', { name: /export/i }).click()
    await expect(page.getByTestId('export-resource-users')).toBeVisible()
    await page.getByTestId('export-resource-users').click()
    await expect(page.getByTestId('export-format-csv')).toBeVisible({ timeout: 10_000 })
    const downloadPromise = page.waitForEvent('download', { timeout: 15_000 })
    await page.getByTestId('export-format-csv').click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/users-export\.csv/i)
  })

  test('export lists all expected resources', {
    tag: [Tags.regression],
  }, async ({ authenticated, settingsPage, page }) => {
    void authenticated
    await settingsPage.gotoData()
    const exportMenu = page.getByTestId('admin-exports-menu')
    await exportMenu.getByRole('button', { name: /export/i }).click()
    for (const id of [
      'users',
      'companies',
      'projects',
      'vendors',
      'specifications',
      'checklist-templates',
      'active-checklists',
    ]) {
      await expect(page.getByTestId(`export-resource-${id}`)).toBeVisible()
    }
  })

  const upload = (page: import('@playwright/test').Page, name = 'acme.zip') =>
    page.getByTestId('import-file-input').setInputFiles({ name, mimeType: 'application/zip', buffer: Buffer.from('PK') })

  test('import: preview first, then confirm, then undo', {
    tag: [Tags.regression, Tags.critical],
  }, async ({ authenticated, settingsPage, page }) => {
    void authenticated
    const sent: string[] = []
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().includes('/imports/')) sent.push(new URL(r.url()).pathname.replace(/.*\/imports/, ''))
    })
    let ran = false
    await page.route(/\/api\/v1\/imports$/, (route) =>
      route.fulfill({ json: ran ? [{ id: 7, status: 'done', file_name: 'acme.zip', created_by: 'admin@example.com', created_at: '2026-12-23T10:00:00Z', created: { projects: 1, specs: 2, checklists: 0, vendors: 0 } }] : [] }))
    await settingsPage.gotoData()
    await upload(page)

    const preview = page.getByTestId('import-preview')
    await expect(preview).toContainText('3 records ready to import into Acme Silicon')
    await expect(preview).toContainText('Nothing has been saved yet')
    await expect(page.getByTestId('import-problems')).toContainText('Specs, row 3')
    await expect(page.getByTestId('import-notes')).toContainText('kept as history')
    expect(sent).toEqual(['/preview'])

    ran = true
    await page.getByTestId('import-confirm').click()
    await expect(page.getByTestId('import-results')).toContainText('Added 1 project, 2 specs')
    await expect(page.getByTestId('import-speclint')).toContainText('1 with blocking issues', { timeout: 10_000 })

    await page.getByTestId('import-undo').click()
    expect(sent).toEqual(['/preview', '/7/confirm']) // asks first
    await page.getByTestId('import-undo-confirm').click()
    await expect(page.getByTestId('import-results')).toContainText('Removed 2 specs')
    await expect(page.getByTestId('import-kept')).toContainText('Falcon')
  })

  test('import: any files go in, and the person can rearrange how they were read', {
    tag: [Tags.regression],
  }, async ({ authenticated, page }) => {
    void authenticated
    type Sent = { default_project: string; mapping: Record<string, { kind: string; uses: string[] }> }
    const sent: Sent[] = []
    let upload = ''
    let state = JSON.parse(JSON.stringify(IMPORT_MESSY))
    await page.route('**/api/v1/imports/preview', (route) => {
      upload = route.request().postDataBuffer()?.toString('latin1') ?? ''
      return route.fulfill({ json: state })
    })
    await page.route('**/api/v1/imports/7/mapping', (route) => {
      const body = route.request().postDataJSON() as Sent
      sent.push(body)
      state = JSON.parse(JSON.stringify(state))
      if (body.default_project) state.loose_specs = 0
      for (const t of state.tables) {
        t.kind = body.mapping[t.id].kind
        body.mapping[t.id].uses.forEach((u, i) => (t.columns[i].use = u))
      }
      return route.fulfill({ json: state })
    })
    await page.goto('/settings?section=data')
    await page.getByTestId('import-file-input').setInputFiles([
      { name: 'm.xlsx', mimeType: '', buffer: Buffer.from('x') },
      { name: 'phy.pdf', mimeType: '', buffer: Buffer.from('p') },
    ])
    await expect(page.getByTestId('import-unsure')).toContainText('1 sheet was not recognized')
    expect(upload).toContain('["m.xlsx","phy.pdf"]')

    // The sheet we couldn't place is first; saying what it is updates the preview.
    const tables = page.getByTestId('import-table')
    await expect(tables.first()).toContainText('Sheet4')
    await tables.first().getByTestId('import-kind').selectOption('vendors')
    await expect(page.getByTestId('import-unsure')).toHaveCount(0)
    expect(sent[0].mapping['m.xlsx|Sheet4']).toEqual({ kind: 'vendors', uses: [] }) // the server guesses the columns

    // A field is filled by one column: the old one gives way.
    await tables.last().getByText('3 columns').click()
    await tables.last().getByTestId('import-use').nth(2).selectOption('name')
    await expect.poll(() => sent.length).toBe(2)
    expect(sent[1].mapping['m.xlsx|Master'].uses).toEqual(['keep', 'file', 'name'])

    await page.getByTestId('import-default-project').fill('Falcon')
    await page.getByTestId('import-default-project').press('Enter')
    await expect.poll(() => sent.length).toBe(3)
    expect(sent[2].default_project).toBe('Falcon')
    await expect(page.getByTestId('import-loose')).toContainText('Specs without a project are assigned to')
  })

  test('import: an unusable file says why, and nothing is previewed', {
    tag: [Tags.regression],
  }, async ({ authenticated, settingsPage, page }) => {
    void authenticated
    await page.route('**/api/v1/imports/preview', (route) => route.fulfill({ status: 400, json: { detail: 'That ZIP is empty.' } }))
    await settingsPage.gotoData()
    await upload(page)
    await expect(page.getByTestId('import-error')).toHaveText('That ZIP is empty.')
    await expect(page.getByTestId('import-preview')).toHaveCount(0)
  })

  test('an old approval is shown as history, not as approved here', {
    tag: [Tags.regression, Tags.critical],
  }, async ({ authenticated, page }) => {
    void authenticated
    await page.route(/\/api\/v1\/specifications\/?(\?.*)?$/, (route) => route.fulfill({ json: [{
      id: '11111111-1111-1111-1111-111111111111', name: 'PHY spec', file_name: 'phy.pdf', mime_type: 'application/pdf', file_path: 'x',
      uploaded_by: 'admin@example.com', uploaded_on: '2026-12-23T10:00:00Z', status: 'Pending',
      legacy_status: 'Approved', legacy_approved_by: 'A. Rao', legacy_approved_on: '2026-02-01',
    }] }))
    await page.goto('/specs')
    await expect(page.getByTestId('old-system-history')).toHaveText('Approved in the old system by A. Rao, 2026-02-01')
    await expect(page.getByText('Approved by', { exact: false })).toHaveCount(0)
  })

  test('engineer does not see Data transfer on Settings', {
    tag: [Tags.regression, Tags.roles],
  }, async ({ authenticatedEngineer, settingsPage, page }) => {
    void authenticatedEngineer
    await settingsPage.goto()
    await settingsPage.expectLoaded()
    await expect(page.getByTestId('settings-export-section')).toHaveCount(0)
    await expect(page.getByTestId('admin-exports-menu')).toHaveCount(0)
    await expect(page.getByTestId('export-data-button')).toHaveCount(0)
  })

  test('System Usage and list pages no longer own Export CTA', {
    tag: [Tags.regression],
  }, async ({ authenticated, adminUsagePage, projectsPage, companiesPage, page }) => {
    void authenticated
    await adminUsagePage.goto()
    await adminUsagePage.expectLoaded()
    await expect(page.getByTestId('admin-exports-menu')).toHaveCount(0)

    await projectsPage.goto()
    await projectsPage.expectLoaded()
    await expect(page.getByTestId('export-data-button')).toHaveCount(0)
    await expect(page.getByTestId('admin-exports-menu')).toHaveCount(0)

    await companiesPage.goto()
    await companiesPage.expectLoaded()
    await expect(page.getByTestId('export-data-button')).toHaveCount(0)
  })
})
