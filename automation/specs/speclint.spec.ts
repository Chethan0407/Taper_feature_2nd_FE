import { test, expect } from '../fixtures'
import { authForModule } from '../helpers'

test.describe('SpecLint — builder & run @authenticated', () => {
  test('loads engine UI', async ({ authenticated, specLintPage }) => {
    void authenticated
    await specLintPage.goto()
    await specLintPage.expectLoaded()
  })

  test('rule builder controls visible', async ({ authenticated, specLintPage }) => {
    void authenticated
    await specLintPage.goto()
    await specLintPage.expectLoaded()
    await expect(specLintPage.patternInput()).toBeVisible({ timeout: 15_000 })
    await specLintPage.expectRunLinterVisible()
  })

  test('negative: add rule without pattern stays on form', async ({ authenticated, specLintPage }) => {
    void authenticated
    await specLintPage.goto()
    await specLintPage.addRuleButton().click()
    await expect(specLintPage.ruleBuilder()).toBeVisible()
  })

  test('edge: clear empty pattern and stay on builder', async ({ authenticated, specLintPage }) => {
    void authenticated
    await specLintPage.goto()
    await specLintPage.expectLoaded()
    await specLintPage.patternInput().fill('temp-pattern')
    await specLintPage.clearPattern()
    await expect(specLintPage.patternInput()).toHaveValue('')
    await expect(specLintPage.ruleBuilder()).toBeVisible()
  })

  test('edge: reset filters / empty rules messaging', async ({ authenticated, specLintPage }) => {
    void authenticated
    await specLintPage.goto()
    await specLintPage.expectLoaded()
    await specLintPage.openFiltersAndReset()
    await specLintPage.expectEmptyRulesOrBuilder()
  })

  test('negative: run linter without selected spec stays disabled', async ({ authenticated, specLintPage }) => {
    void authenticated
    await specLintPage.goto()
    await specLintPage.expectLoaded()
    await specLintPage.expectRunDisabledWithoutSpec()
  })
})

test.describe('SpecLint — live add rule', () => {
  test('add rule with type + severity + pattern', {
    tag: ['@critical', '@integration', '@regression'],
  }, async ({ page, specLintPage }) => {
    test.setTimeout(120_000)
    await authForModule(page)
    const pattern = `E2EFIXME_${Date.now()}`

    await specLintPage.goto()
    await specLintPage.expectLoaded()
    await specLintPage.addRuleWithAllFields(pattern)
    await expect(page.getByText(pattern).first()).toBeVisible({ timeout: 20_000 })
  })

  test('a rule without a severity does not blank the page', { tag: ['@regression'] }, async ({ page, specLintPage }) => {
    await authForModule(page)
    await page.route('**/api/v1/speclint/rules**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          results: [{ id: 1, rule_type: 'ForbiddenKeyword', pattern: 'NOSEVERITY', severity: null }],
          pagination: { total: 1 },
        }),
      }),
    )
    await specLintPage.goto()
    await specLintPage.expectLoaded()
    await expect(page.getByText('NOSEVERITY').first()).toBeVisible({ timeout: 15_000 })
  })
})
