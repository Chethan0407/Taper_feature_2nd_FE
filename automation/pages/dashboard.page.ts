import { type Locator, expect } from '@playwright/test'
import { AppShellPage } from './app-shell.page'

export class DashboardPage extends AppShellPage {
  readonly path = '/dashboard'

  title(): Locator {
    return this.heading(/good (morning|afternoon|evening)/i)
  }

  liveStatus(): Locator {
    return this.page.getByTestId('live-status')
  }

  tapeouts(): Locator {
    return this.page.getByTestId('tapeouts')
  }

  emptyState(): Locator {
    return this.page.getByText(/start your first tape-out/i).first()
  }

  needsYou(): Locator {
    return this.page.getByTestId('needs-you')
  }

  activity(): Locator {
    return this.page.getByTestId('activity')
  }

  /** Either the live tape-out cards or the first-project empty state. */
  async expectContent() {
    await expect(this.tapeouts().or(this.emptyState())).toBeVisible({ timeout: 15_000 })
  }

  adminNotice(): Locator {
    return this.page.getByText(/system usage is (for )?(admin|superuser)/i).first()
  }

  dismissNotice(): Locator {
    return this.button(/dismiss/i)
  }

  async expectLoaded() {
    await this.waitForUrl(/\/dashboard/)
    await this.expectVisible(this.title())
  }


}
