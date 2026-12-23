/** One colour per kind of vendor, used for the initial tile in vendor lists. */
export function vendorAccent(type?: string | null): string {
  const t = String(type ?? '').toLowerCase()
  if (t.includes('foundry')) return '#0ea5e9'
  if (t.includes('eda')) return '#8b5cf6'
  if (t.includes('osat') || t.includes('packag') || t.includes('test')) return '#f59e0b'
  if (t.includes('ip')) return '#d946ef'
  return '#14b8a6'
}
