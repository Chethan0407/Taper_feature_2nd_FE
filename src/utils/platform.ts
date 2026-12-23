/**
 * True inside the Tauri desktop app (dev and release builds), false in a browser.
 * Tauri 2 injects `__TAURI_INTERNALS__` into its webview before app code runs.
 */
export const isDesktopApp: boolean =
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

/** Built for a company's own server (`vite build --mode private`). */
export const isPrivateServer = import.meta.env.VITE_PRIVATE === '1'
