/**
 * Route same-origin `/api/...` calls to VITE_API_ORIGIN when it is set.
 *
 * The web app talks to the API on its own origin (`/api` is proxied by Vite in
 * dev and by nginx in prod). The desktop app (Tauri) is served from
 * `tauri://localhost`, so relative `/api` URLs would go nowhere. Many call sites
 * use plain `fetch('/api/...')` / `axios.get('/api/...')`; instead of touching
 * each one, this prefixes them in one place. No-op when VITE_API_ORIGIN is empty,
 * so the web build is unchanged.
 */
import axios from 'axios'
import { API_ORIGIN, resolveApiUrl } from '../config/api'

const isApiPath = (url: string) => url.startsWith('/api/') || url === '/api'

export function installApiOriginShim(): void {
  if (!API_ORIGIN) return

  const nativeFetch = window.fetch.bind(window)
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string' && isApiPath(input)) {
      return nativeFetch(resolveApiUrl(input), init)
    }
    if (input instanceof Request) {
      const url = new URL(input.url)
      if (url.origin === window.location.origin && isApiPath(url.pathname)) {
        return nativeFetch(new Request(resolveApiUrl(url.pathname + url.search), input), init)
      }
    }
    return nativeFetch(input, init)
  }

  axios.defaults.baseURL = API_ORIGIN
}

/** Absolute URL for backend-served media paths such as `/api/v1/media/...`. */
export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return ''
  return isApiPath(url) ? resolveApiUrl(url) : url
}
