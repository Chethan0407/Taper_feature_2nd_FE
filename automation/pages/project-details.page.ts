import { type Locator, expect } from '@playwright/test'
import { AppShellPage } from './app-shell.page'

/** Project details — /projects/:id */
export class ProjectDetailsPage extends AppShellPage {
  readonly path = '/projects'

  async gotoId(id: string | number) {
    await this.page.goto(`${this.path}/${id}`)
  }

  /** The project tabs render once the page has mounted (the old quality-score heading is gone). */
  qualityHeading(): Locator {
    return this.page.getByTestId('project-detail-tabs')
  }

  errorHeading(): Locator {
    return this.heading(/error loading project/i)
  }

  retryButton(): Locator {
    return this.button(/^retry$/i)
  }

  refreshPageButton(): Locator {
    return this.button(/refresh page/i)
  }

  goToLoginButton(): Locator {
    return this.button(/go to login/i)
  }

  addSpecButton(): Locator {
    return this.button(/add spec|add first spec/i)
  }

  addChecklistButton(): Locator {
    return this.button(/add checklist|add first checklist/i)
  }

  projectName(name: string | RegExp): Locator {
    return this.page.getByText(name).first()
  }

  async expectLoaded() {
    await this.page.waitForURL(/\/projects\/.+/, { timeout: 15_000 })
    // Project tabs OR error OR still loading — any means the page mounted
    const quality = this.qualityHeading()
    const err = this.errorHeading()
    const loading = this.page.getByText(/loading project/i)
    await expect
      .poll(async () => {
        return (
          (await quality.isVisible().catch(() => false)) ||
          (await err.isVisible().catch(() => false)) ||
          (await loading.isVisible().catch(() => false))
        )
      }, { timeout: 15_000 })
      .toBeTruthy()
  }

  async expectErrorState() {
    await expect(this.errorHeading()).toBeVisible({ timeout: 15_000 })
    await expect(this.retryButton()).toBeVisible()
    await expect(this.refreshPageButton()).toBeVisible()
  }

  async expectQualitySection() {
    await expect(this.qualityHeading()).toBeVisible({ timeout: 15_000 })
  }

  /** "Specs and checklists" tab (was called Overview before the top-bar tabs). */
  overviewTab(): Locator {
    return this.page.getByTestId('project-tab-specs')
  }

  tab(key: 'readiness' | 'signoffs' | 'waivers' | 'foundry' | 'specs'): Locator {
    return this.page.getByTestId(`project-tab-${key}`)
  }

  async openTab(key: 'readiness' | 'signoffs' | 'waivers' | 'foundry' | 'specs') {
    await this.tab(key).click()
    await expect(this.tab(key)).toHaveAttribute('aria-current', 'page')
  }

  readinessTab(): Locator {
    return this.page.getByTestId('project-tab-readiness')
  }

  readinessPanel(): Locator {
    return this.page.getByTestId('tapeout-readiness-tab')
  }

  async openReadinessTab() {
    await this.readinessTab().click()
    await expect(this.readinessPanel()).toBeVisible({ timeout: 15_000 })
  }

  /** Overview tab: live readiness header, gaps and the freeze control. */
  async expectReadinessBoard() {
    await expect(this.readinessPanel()).toBeVisible({ timeout: 15_000 })
    await expect(this.page.getByTestId('readiness-blockers')).toBeVisible()
    await expect(this.page.getByTestId('readiness-gaps')).toBeVisible()
    await expect(this.page.getByTestId('readiness-freeze-btn')).toBeVisible()
  }

  linkModal(): Locator {
    return this.page.getByTestId('link-modal')
  }

  async linkChecklistByName(name?: string | RegExp) {
    await this.addChecklistButton().click()
    await expect(this.linkModal()).toBeVisible({ timeout: 10_000 })

    const options = this.linkModal().locator('[data-testid^="link-option-"]')
    await expect(options.first()).toBeVisible({ timeout: 15_000 })

    if (name) {
      const named = options.filter({ hasText: name }).first()
      if (await named.isVisible().catch(() => false)) {
        await named.click()
      } else {
        await options.first().click()
      }
    } else {
      await options.first().click()
    }

    await expect(this.linkModal().getByText(/^Selected$/i).first()).toBeVisible({ timeout: 5_000 })
    await expect(this.page.getByTestId('link-modal-submit')).toBeEnabled()
    await this.page.getByTestId('link-modal-submit').click()
    await expect(this.linkModal()).toBeHidden({ timeout: 20_000 })
  }

  async linkSpecByName(name: string | RegExp) {
    await this.addSpecButton().click()
    await expect(this.linkModal()).toBeVisible({ timeout: 10_000 })
    const option = this.linkModal().getByText(name).first()
    await option.click()
    await this.page.getByTestId('link-modal-submit').click()
    await expect(this.linkModal()).toBeHidden({ timeout: 15_000 })
  }
}
