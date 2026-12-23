// Shared helpers for the live views (dashboard, project header): gate labels and tones,
// tape-out countdowns, relative times, and the "Needs you" list derived from real project data.
import { reactive } from 'vue'
import type { ProjectReadiness, SignoffGate, Waiver } from '@/utils/readiness-api'

/** Counts for the open tape-out's tabs (filled by ProjectLiveHeader, read by the top bar). */
export const liveCounts = reactive({ projectId: '', openGates: 0, openWaivers: 0, expiredWaivers: 0 })

const GATE_LABELS: Record<string, string> = {
  IR_EM: 'IR/EM',
  PACKAGING: 'Packaging',
  FOUNDRY: 'Foundry',
  ANTENNA: 'Antenna',
}

export function gateLabel(g: { gate_type?: string; type?: string; name?: string }) {
  const t = String(g.gate_type || g.type || g.name || 'Gate')
  return GATE_LABELS[t.toUpperCase()] || t.replace(/_/g, ' ')
}

export type GateTone = 'pass' | 'fail' | 'waived' | 'stale' | 'review' | 'pending'

export function gateTone(g: SignoffGate): GateTone {
  if (g.is_stale) return 'stale'
  const s = String(g.status || 'pending').toLowerCase()
  if (s === 'pass' || s === 'passed') return 'pass'
  if (s === 'fail' || s === 'failed') return 'fail'
  if (s === 'waived') return 'waived'
  if (g.report_name || g.report_url) return 'review'
  return 'pending'
}

export const GATE_TONE_CLASS: Record<GateTone, string> = {
  pass: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300',
  fail: 'bg-red-500/10 text-red-700 ring-red-500/25 dark:text-red-300',
  waived: 'bg-violet-500/10 text-violet-700 ring-violet-500/25 dark:text-violet-300',
  stale: 'bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300',
  review: 'bg-sky-500/10 text-sky-700 ring-sky-500/25 dark:text-sky-300',
  pending: 'bg-zinc-500/5 text-zinc-500 ring-zinc-500/15 dark:text-zinc-400',
}

export const GATE_TONE_WORD: Record<GateTone, string> = {
  pass: 'Passed',
  fail: 'Failed',
  waived: 'Waived',
  stale: 'Re-run needed',
  review: 'In review',
  pending: 'No report yet',
}

/** A waived gate counts as cleared: someone approved going ahead without it. */
export const isCleared = (g: SignoffGate) => ['pass', 'waived'].includes(gateTone(g))

const GATE_ORDER: GateTone[] = ['pass', 'waived', 'review', 'stale', 'fail', 'pending']
export const sortGates = (gates: SignoffGate[]) =>
  [...gates].sort((a, b) => GATE_ORDER.indexOf(gateTone(a)) - GATE_ORDER.indexOf(gateTone(b)))

const DAY = 86_400_000

export function daysUntil(iso?: string | null, now = Date.now()): number | null {
  if (!iso) return null
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return null
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  const end = new Date(t)
  end.setHours(0, 0, 0, 0)
  return Math.round((end.getTime() - start.getTime()) / DAY)
}

/** "tape-out in 5 days", "tape-out today", "tape-out 3 days late" */
export function tapeoutPhrase(days: number) {
  if (days === 0) return 'tape-out today'
  const n = Math.abs(days)
  const unit = n === 1 ? 'day' : 'days'
  return days > 0 ? `tape-out in ${n} ${unit}` : `tape-out ${n} ${unit} late`
}

export function relativeTime(iso?: string | null, now = Date.now()): string {
  if (!iso) return ''
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  const s = Math.round((now - t) / 1000)
  const future = s < 0
  const a = Math.abs(s)
  let out: string
  if (a < 45) return future ? 'in a moment' : 'just now'
  else if (a < 3600) out = `${Math.round(a / 60)}m`
  else if (a < 86_400) out = `${Math.round(a / 3600)}h`
  else if (a < 2 * 86_400) return future ? 'tomorrow' : 'yesterday'
  else if (a < 30 * 86_400) out = `${Math.round(a / 86_400)}d`
  else return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  return future ? `in ${out}` : `${out} ago`
}

export function shortDate(iso?: string | null) {
  if (!iso) return ''
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function personName(email?: string | null) {
  if (!email) return 'Someone'
  const local = String(email).split('@')[0] || email
  return local.charAt(0).toUpperCase() + local.slice(1)
}

export type Severity = 'critical' | 'warning' | 'info'

export type NeedItem = {
  key: string
  severity: Severity
  title: string
  detail: string
  action: string
  projectId: string | number
  projectName: string
  /** Which tape-out tab handles it. */
  tab?: 'readiness' | 'signoffs' | 'waivers'
}

export type ProjectLive = {
  id: string | number
  name: string
  targetDate?: string | null
  readiness: ProjectReadiness | null
  gates: SignoffGate[]
  waivers: Waiver[]
  /** The latest load failed: anything shown is old or missing, never a real zero. */
  failed?: boolean
}

/** What needs a person's attention across projects, most urgent first. */
export function needsYou(projects: ProjectLive[], now = Date.now()): NeedItem[] {
  const items: NeedItem[] = []
  for (const p of projects) {
    const base = { projectId: p.id, projectName: p.name }
    const left = daysUntil(p.targetDate, now)
    const soon = left !== null && left <= 14
    if (p.readiness && p.readiness.is_design_frozen === false) {
      items.push({ ...base, key: `${p.id}-freeze`, severity: soon ? 'critical' : 'info', title: 'Design is not frozen yet', detail: left !== null ? tapeoutPhrase(left).replace(/^t/, 'T') : 'Freeze it before sign-off runs', action: 'Open' })
    }
    for (const w of p.waivers) {
      const status = String(w.status || '').toLowerCase()
      const exp = typeof w.expires_at === 'string' ? (w.expires_at as string) : null
      const d = daysUntil(exp, now)
      const owner = (w.owner_email || w.created_by) as string | undefined
      if (status === 'approved' && d !== null && d < 0) {
        items.push({ ...base, key: `${p.id}-w${w.id}-exp`, tab: 'waivers', severity: 'critical', title: `Waiver “${w.title || w.rule_id}” expired ${relativeTime(exp, now)}`, detail: `Blocks tape-out${owner ? ` · raised by ${personName(owner)}` : ''}`, action: 'Review' })
      } else if (status === 'approved' && d !== null && d <= 14) {
        items.push({ ...base, key: `${p.id}-w${w.id}-soon`, tab: 'waivers', severity: 'warning', title: `Waiver “${w.title || w.rule_id}” expires ${d === 0 ? 'today' : `in ${d} days`}`, detail: 'Renew it or fix the violation', action: 'Review' })
      } else if (status === 'open') {
        const blocker = String(w.severity || '').toLowerCase() === 'blocker'
        items.push({ ...base, key: `${p.id}-w${w.id}-open`, tab: 'waivers', severity: blocker ? 'critical' : 'warning', title: `Waiver “${w.title || w.rule_id}” awaits review`, detail: `${blocker ? 'Blocker' : 'Raised'}${owner ? ` by ${personName(owner)}` : ''}`, action: 'Review' })
      }
    }
    const noReport: string[] = []
    for (const g of p.gates) {
      const tone = gateTone(g)
      const name = gateLabel(g)
      if (tone === 'fail') {
        const head = g.report_summary?.headline
        items.push({ ...base, key: `${p.id}-g${g.id}-fail`, tab: 'signoffs', severity: 'critical', title: `${name} failed`, detail: head || 'Fix and upload a new report', action: 'Open' })
      } else if (tone === 'stale') {
        items.push({ ...base, key: `${p.id}-g${g.id}-stale`, tab: 'signoffs', severity: 'warning', title: `${name} sign-off predates the design freeze`, detail: 'Re-run it on the frozen design', action: 'Open' })
      } else if (tone === 'review') {
        items.push({ ...base, key: `${p.id}-g${g.id}-review`, tab: 'signoffs', severity: 'warning', title: `Review the ${name} report`, detail: `Uploaded${g.uploaded_by ? ` by ${personName(g.uploaded_by as string)}` : ''}${g.updated_at ? ` · ${relativeTime(g.updated_at, now)}` : ''}`, action: 'Review' })
      } else if (tone === 'pending') {
        noReport.push(name)
      }
    }
    if (noReport.length) {
      items.push({
        ...base,
        key: `${p.id}-noreport`,
        severity: soon ? 'warning' : 'info',
        title: noReport.length === 1 ? `${noReport[0]} has no report yet` : `${noReport.length} gates have no report yet`,
        detail: `${noReport.slice(0, 4).join(', ')}${noReport.length > 4 ? '…' : ''}${left !== null ? ` · ${tapeoutPhrase(left)}` : ''}`,
        action: 'Open',
      })
    }
  }
  const rank: Record<Severity, number> = { critical: 0, warning: 1, info: 2 }
  return items.sort((a, b) => rank[a.severity] - rank[b.severity])
}

export type FeedEvent = { key: string; at: string; text: string; projectId: string | number; tone: 'good' | 'bad' | 'neutral' }

/** A readable timeline built from what each project record already says happened. */
export function projectFeed(projects: ProjectLive[]): FeedEvent[] {
  const out: FeedEvent[] = []
  for (const p of projects) {
    const r = p.readiness
    if (r?.design_frozen_at) {
      out.push({ key: `${p.id}-frozen`, at: r.design_frozen_at as string, text: `${personName(r.design_frozen_by as string)} froze the design of ${p.name}`, projectId: p.id, tone: 'good' })
    }
    for (const g of p.gates) {
      const tone = gateTone(g)
      if (g.reviewed_at && (tone === 'pass' || tone === 'fail' || tone === 'waived')) {
        out.push({ key: `${p.id}-g${g.id}-rev`, at: g.reviewed_at, text: `${personName(g.reviewed_by)} marked ${gateLabel(g)} ${GATE_TONE_WORD[tone].toLowerCase()}`, projectId: p.id, tone: tone === 'fail' ? 'bad' : 'good' })
      } else if (g.updated_at && (g.report_name || g.report_url)) {
        out.push({ key: `${p.id}-g${g.id}-up`, at: g.updated_at, text: `${personName(g.uploaded_by as string)} uploaded the ${gateLabel(g)} report`, projectId: p.id, tone: 'neutral' })
      }
    }
    for (const w of p.waivers) {
      if (w.reviewed_at) {
        out.push({ key: `${p.id}-w${w.id}-rev`, at: w.reviewed_at as string, text: `${personName(w.reviewed_by as string)} ${String(w.status) === 'rejected' ? 'rejected' : 'approved'} waiver “${w.title || w.rule_id}”`, projectId: p.id, tone: String(w.status) === 'rejected' ? 'bad' : 'good' })
      } else if (w.created_at) {
        out.push({ key: `${p.id}-w${w.id}-new`, at: w.created_at as string, text: `${personName(w.created_by as string)} raised waiver “${w.title || w.rule_id}”`, projectId: p.id, tone: 'neutral' })
      }
    }
  }
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
}
