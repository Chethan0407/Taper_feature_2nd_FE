import { resolveApiUrl } from '@/config/api'
import { authenticatedFetch } from '@/utils/auth-requests'

export type TeamMember = {
  id: number
  email: string
  full_name?: string | null
  role?: string | null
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

export const fetchTeam = () => call<{ members: TeamMember[]; can_manage: boolean }>('/members')
export const setMemberRole = (id: number, role: string) =>
  call<TeamMember>(`/members/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) })
export const fetchInvites = () => call<TeamInvite[]>('/invites')
export const createInvite = (email: string, role: string) =>
  call<TeamInvite>('/invites', { method: 'POST', body: JSON.stringify({ email, role }) })
export const revokeInvite = (id: number) => call<{ ok: boolean }>(`/invites/${id}`, { method: 'DELETE' })
