/**
 * Light / dark theme. Dark is the default; the choice is saved in localStorage.
 * Keep sync logic aligned with the inline script in index.html (FOUC prevention).
 */
import { ref } from 'vue'

export type ThemePreference = 'light' | 'dark'

const BG: Record<ThemePreference, string> = { dark: '#111214', light: '#f7f8fa' }

function readPreference(): ThemePreference {
  if (typeof localStorage === 'undefined') return 'dark'
  return localStorage.theme === 'light' ? 'light' : 'dark'
}

/** Reactive current theme, for toggles. */
export const currentTheme = ref<ThemePreference>(readPreference())

export function getThemePreference(): ThemePreference {
  return currentTheme.value
}

function applyToDocument(pref: ThemePreference): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('dark', pref === 'dark')
  root.style.backgroundColor = BG[pref]
  root.style.colorScheme = pref
}

/** Re-apply the saved theme to <html>. */
export function syncDarkClass(): void {
  applyToDocument(currentTheme.value)
}

export function applyThemePreference(pref: ThemePreference = 'dark'): void {
  currentTheme.value = pref
  if (typeof localStorage !== 'undefined') localStorage.theme = pref
  applyToDocument(pref)
}

export function toggleTheme(): void {
  applyThemePreference(currentTheme.value === 'dark' ? 'light' : 'dark')
}

/** Call once at app bootstrap. */
export function initTheme(): void {
  currentTheme.value = readPreference()
  applyToDocument(currentTheme.value)
}
