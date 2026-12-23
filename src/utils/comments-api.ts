import { authenticatedFetch } from '@/utils/auth-requests'

export type MentionPerson = { id: number; name: string; email: string; avatar_url?: string | null }

export type CommentTarget = 'project' | 'spec' | 'checklist'

export type TeamComment = {
  id: number
  content: string
  author_id: number
  author_name: string
  user_email?: string | null
  created_at: string
  updated_at?: string | null
  /** how long its author can still edit or delete it, when the server sent it */
  change_seconds_left?: number
  /** the same as a moment in this browser's time (set by the comments box) */
  changeUntil?: number
  /** mentioned people who can't open this item, so they got no alert */
  not_alerted?: string[]
}

const BASE = '/api/v1/comments'

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await authenticatedFetch(url, init)
  if (!res.ok) {
    const detail = (await res.json().catch(() => null))?.detail
    throw new Error(typeof detail === 'string' ? detail : 'Something went wrong. Please try again.')
  }
  return res.json()
}
const send = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export const fetchComments = (type: CommentTarget, id: string | number) =>
  call<TeamComment[]>(`${BASE}/?${new URLSearchParams({ entity_type: type, entity_id: String(id), limit: '1000' })}`)

/** Who can be mentioned: teammates who can open this item. */
export const fetchPeople = (type: CommentTarget, id: string | number) =>
  call<MentionPerson[]>(`${BASE}/people?${new URLSearchParams({ entity_type: type, entity_id: String(id) })}`)

export const postComment = (type: CommentTarget, id: string | number, content: string) =>
  call<TeamComment>(`${BASE}/`, send('POST', { entity_type: type, entity_id: id, content }))

export const editComment = (id: number, content: string) => call<TeamComment>(`${BASE}/${id}`, send('PUT', { content }))

export const deleteComment = (id: number) => call<boolean>(`${BASE}/${id}`, { method: 'DELETE' })

/** Comment counts by item id. Optional decoration, so a failure is just "no counts". */
export async function fetchCommentCounts(type: CommentTarget, ids: Array<string | number>): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  for (let i = 0; i < ids.length; i += 100) {
    const q = new URLSearchParams({ entity_type: type })
    ids.slice(i, i + 100).forEach((id) => q.append('entity_id', String(id)))
    Object.assign(out, await call<Record<string, number>>(`${BASE}/counts?${q}`).catch(() => ({})))
  }
  return out
}
