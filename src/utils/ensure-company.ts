import { shallowRef } from 'vue'
import { useCompaniesStore } from '@/stores/companies'

/** Set while "What is your company called?" is open; App.vue shows the dialog. */
export const companyPrompt = shallowRef<((created: boolean) => void) | null>(null)

/**
 * Projects, sample data and imports all belong to a company, and a new customer has none yet.
 * Ask for its name once, right where it is needed. False: they closed the question.
 */
export async function ensureCompany(): Promise<boolean> {
  const store = useCompaniesStore()
  if (!store.companies.length) await store.loadCompanies()
  // If the list could not be loaded, let the action itself report what is wrong.
  if (store.companies.length || store.error) return true
  companyPrompt.value?.(false)
  return new Promise((resolve) => {
    companyPrompt.value = (created) => {
      companyPrompt.value = null
      resolve(created)
    }
  })
}
