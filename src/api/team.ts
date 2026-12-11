import { resolveApiUrl } from '@/config/api'
import { authenticatedFetch } from '@/utils/auth-requests'

/** Work roles. Admin and final sign-off are separate switches. */
export type WorkRole = 'lead' | 'engineer' | 'approver' | 'viewer'

export type TeamMember = {
  id: number
  email: string
  full_name?: string | null
  role: WorkRole
  is_org_admin: boolean
  final_signoff: boolean
  paid_seat: boolean
  is_active?: boolean
  is_superuser?: boolean
}

export type TeamInvite = {
  id: number
  email: string
  role: string
  status: string
  invited_by: string
  expires_at: string
  link: string
  email_sent?: boolean
}

export type Seats = {
  plan: string
  seat_limit: number
  used: number
  pending_invites: number
  viewers: number
  available: number
}

export type RoleOption = { value: WorkRole; label: string; paid: boolean }

async function readError(res: Response): Promise<string> {
  const text = await res.text().catch(() => '')
  try {
    const data = JSON.parse(text)
    return typeof data.detail === 'string' ? data.detail : data.message || text || res.statusText
  } catch {
    return text || res.statusText
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authenticatedFetch(resolveApiUrl(`/api/v1/team${path}`), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  })
  if (!res.ok) throw new Error(await readError(res))
  return res.json()
}

export const fetchTeam = () =>
  call<{ members: TeamMember[]; can_manage: boolean; seats: Seats; roles: RoleOption[] }>('/members')
export const updateMember = (
  id: number,
  patch: { role?: WorkRole; is_org_admin?: boolean; final_signoff?: boolean },
) => call<TeamMember>(`/members/${id}/role`, { method: 'PUT', body: JSON.stringify(patch) })
export const fetchInvites = () => call<TeamInvite[]>('/invites')
export const createInvite = (email: string, role: string) =>
  call<TeamInvite>('/invites', { method: 'POST', body: JSON.stringify({ email, role }) })
export const revokeInvite = (id: number) => call<{ ok: boolean }>(`/invites/${id}`, { method: 'DELETE' })

export const ROLE_LABELS: Record<string, string> = {
  lead: 'Project lead',
  engineer: 'Engineer',
  approver: 'Approver',
  viewer: 'Viewer',
}
export const ROLE_HINTS: Record<string, string> = {
  lead: 'Creates projects, assigns checklists, does and approves work',
  engineer: 'Submits check results and uploads evidence',
  approver: 'Reviews evidence and approves checks',
  viewer: 'Read-only status and dashboards — free',
}
