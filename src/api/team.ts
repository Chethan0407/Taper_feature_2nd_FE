import { resolveApiUrl } from '@/config/api'
import { authenticatedFetch } from '@/utils/auth-requests'

/**
 * RBAC v2 — five independent things:
 * seat (licensed?) · roles (what) · project (where) · domains (which checks) · sign-off authority.
 */
export type Role = 'owner' | 'org_admin' | 'manager' | 'engineer' | 'reviewer' | 'signoff' | 'viewer' | 'vendor'

export type ProjectGrant = {
  project_id: number
  project_name: string
  roles: Role[]
  eng_domains: string[]
  access: boolean
}

export type TeamMember = {
  id: number
  email: string
  full_name?: string | null
  roles: Role[]
  role: Role
  role_labels: string[]
  licensed: boolean
  seat: 'paid' | 'free' | 'guest'
  all_projects: boolean
  eng_domains: string[]
  vendor_id?: number | null
  projects: ProjectGrant[]
  is_active?: boolean
  deactivated: boolean
  is_superuser?: boolean
  /** Joined before invites were required: an admin keeps or removes them. */
  needs_review?: boolean
}

export type TeamInvite = {
  id: number
  email: string
  roles: Role[]
  role_labels: string[]
  all_projects: boolean
  project_ids: number[]
  eng_domains: string[]
  seat: 'paid' | 'free' | 'guest'
  status: string
  invited_by: string
  expires_at: string
  link: string | null
  email_sent?: boolean
}

export type Seats = {
  plan: string
  seat_limit: number
  features: Record<string, boolean>
  used: number
  pending_invites: number
  assigned: number
  viewers: number
  vendors: number
  deactivated: number
  available: number
  utilization: number
  plans?: Record<string, { seats: number; features: string[] }>
  feature_labels?: Record<string, string>
}

export type Option = { value: string; label: string; paid?: boolean; org_level?: boolean }

export type TeamResponse = {
  members: TeamMember[]
  can_manage: boolean
  can_manage_admins: boolean
  seats: Seats
  roles: Option[]
  domains: Option[]
}

export type ProjectPerson = {
  user_id: number
  email: string
  full_name?: string | null
  access: boolean
  via: 'admin' | 'project' | 'all_projects' | 'none'
  roles: Role[]
  project_roles: Role[]
  eng_domains: string[]
  licensed: boolean
}

export type ProjectAccess = {
  project_id: number
  project_name: string
  can_manage: boolean
  people: ProjectPerson[]
  domain_leads: { domain: string; label: string; reviewers: string[] }[]
  signoff_authorities: string[]
}

export type AuditEntry = { id: number; who: string; action: string; entity: string; details: unknown; when: string }

async function readError(res: Response): Promise<string> {
  const text = await res.text().catch(() => '')
  try {
    const data = JSON.parse(text)
    return typeof data.detail === 'string' ? data.detail : data.message || text || res.statusText
  } catch {
    return text || res.statusText
  }
}

async function get<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await authenticatedFetch(resolveApiUrl(url), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  })
  if (!res.ok) throw new Error(await readError(res))
  return res.json()
}

const call = <T>(path: string, init?: RequestInit) => get<T>(`/api/v1/team${path}`, init)
const json = (method: string, body?: unknown): RequestInit => ({ method, body: body ? JSON.stringify(body) : undefined })

export const fetchTeam = () => call<TeamResponse>('/members')
export const fetchSeats = () => call<Seats>('/seats')
export const updateMember = (
  id: number,
  patch: { roles?: Role[]; all_projects?: boolean; eng_domains?: string[] },
) => call<TeamMember>(`/members/${id}`, json('PUT', patch))
export const assignSeat = (id: number) => call<TeamMember>(`/members/${id}/seat`, json('POST'))
export const revokeSeat = (id: number) => call<TeamMember>(`/members/${id}/seat`, json('DELETE'))
export const deactivateMember = (id: number) => call<TeamMember>(`/members/${id}/deactivate`, json('POST'))
export const reactivateMember = (id: number) => call<TeamMember>(`/members/${id}/reactivate`, json('POST'))

export type InviteBody = {
  email: string
  roles: Role[]
  all_projects: boolean
  project_ids?: number[]
  eng_domains?: string[]
  vendor_id?: number | null
}
export const fetchInvites = () => call<TeamInvite[]>('/invites')
export const createInvite = (body: InviteBody) => call<TeamInvite>('/invites', json('POST', body))
export const bulkInvite = (body: { text: string; roles: Role[]; all_projects: boolean; project_ids?: number[]; eng_domains?: string[] }) =>
  call<{ invited: TeamInvite[]; skipped: { email: string; reason: string }[]; seats: Seats }>(
    '/invites/bulk',
    json('POST', body),
  )
export const keepMember = (id: number) => call<TeamMember>(`/members/${id}/keep`, json('POST'))

/** TapeOutOps staff only: open a workspace for a new company by inviting the person who runs it. */
export type NewCompanies = { invites: TeamInvite[]; refused: { email: string; when: string }[] }
export const fetchNewCompanies = () => call<NewCompanies>('/companies')
export const inviteCompany = (email: string) => call<TeamInvite>('/companies', json('POST', { email }))
export const revokeInvite = (id: number) => call<{ ok: boolean }>(`/invites/${id}`, json('DELETE'))
/** Invite tokens are stored hashed, so a link can only be shown when it's made: this makes a new one. */
export const newInviteLink = (id: number) => call<TeamInvite>(`/invites/${id}/link`, json('POST'))

export const fetchProjectAccess = (projectId: number) => call<ProjectAccess>(`/projects/${projectId}/access`)
export const setProjectAccess = (
  projectId: number,
  userId: number,
  body: { access: boolean; roles?: Role[]; eng_domains?: string[] },
) => call<ProjectAccess>(`/projects/${projectId}/access/${userId}`, json('PUT', body))
export const resetProjectAccess = (projectId: number, userId: number) =>
  call<ProjectAccess>(`/projects/${projectId}/access/${userId}`, json('DELETE'))

export const fetchPermissionHistory = () => call<AuditEntry[]>('/audit')

/** Light lists for pickers. */
export const listProjects = () => get<{ id: number; name: string }[]>('/api/v1/projects/')
export const listVendors = () =>
  get<{ id: number; name: string }[] | { items: { id: number; name: string }[] }>('/api/v1/vendors/').then((v) =>
    Array.isArray(v) ? v : v.items || [],
  )

export const ROLE_LABELS: Record<string, string> = {
  owner: 'Organization Owner',
  org_admin: 'Organization Admin',
  manager: 'Tapeout Manager',
  engineer: 'Engineer',
  reviewer: 'Reviewer / Domain Lead',
  signoff: 'Sign-off Authority',
  viewer: 'Viewer',
  vendor: 'External Vendor',
}

export const ROLE_HINTS: Record<string, string> = {
  owner: 'Billing, plan and who the admins are',
  org_admin: 'Invites people, assigns roles and seats — approves nothing',
  manager: 'Creates projects, checklists and readiness plans; assigns work',
  engineer: 'Runs checks and uploads evidence in their domains',
  reviewer: 'Approves or rejects checks in their domains',
  signoff: 'Approves waivers and gives final tapeout sign-off',
  viewer: 'Read-only dashboards and status — free',
  vendor: 'Guest: only specs shared with their company under NDA — free',
}

export const ROLE_ORDER: Role[] = ['owner', 'org_admin', 'manager', 'engineer', 'reviewer', 'signoff', 'viewer', 'vendor']

/** Role × permission matrix shown in the Roles tab (mirrors app/services/permissions.py). */
export const ROLE_MATRIX: { label: string; roles: Role[] }[] = [
  { label: 'Billing & plan, manage admins', roles: ['owner'] },
  { label: 'Invite people, assign roles & seats', roles: ['owner', 'org_admin'] },
  { label: 'Create projects, manage project members', roles: ['org_admin', 'manager'] },
  { label: 'Create checklists & readiness plans, assign checks', roles: ['manager'] },
  { label: 'Run checks, upload evidence, request waivers', roles: ['manager', 'engineer'] },
  { label: 'Approve / reject checks (own domains)', roles: ['reviewer'] },
  { label: 'Approve waivers, final sign-off', roles: ['signoff'] },
  { label: 'View audit logs', roles: ['owner', 'org_admin', 'manager', 'reviewer', 'signoff'] },
  { label: 'View dashboards & status', roles: ['owner', 'org_admin', 'manager', 'engineer', 'reviewer', 'signoff', 'viewer'] },
  { label: 'See specs shared with their company (NDA)', roles: ['vendor'] },
]

export const PLAN_LABELS: Record<string, string> = {
  starter: 'Starter',
  professional: 'Professional',
  enterprise: 'Enterprise',
}

/** The cheapest plan that includes each paid feature. */
export const FEATURE_TIER: Record<string, string> = {
  external_vendor_access: 'Professional',
  custom_approval_workflows: 'Professional',
  custom_roles: 'Enterprise',
  approval_delegation: 'Enterprise',
  sso_saml: 'Enterprise',
  scim: 'Enterprise',
}
