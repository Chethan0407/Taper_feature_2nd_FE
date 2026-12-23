type Legacy = { legacy_status?: string | null; legacy_approved_by?: string | null; legacy_approved_on?: string | null }

/** What an imported spec's old system recorded, e.g. "Approved in the old system by A. Rao, 2026-02-01". */
export function oldSystemHistory(s: Legacy): string {
  if (!s.legacy_status && !s.legacy_approved_by) return ''
  return `${s.legacy_status || 'Approved'} in the old system${s.legacy_approved_by ? ` by ${s.legacy_approved_by}` : ''}${s.legacy_approved_on ? `, ${s.legacy_approved_on}` : ''}`
}
