import { authenticatedFetch } from '@/utils/auth-requests'

export type ChatContact = {
  id: number
  name: string
  email: string
  /** company name, or "TapeOutOps support" */
  company?: string
  same_company?: boolean
  support?: boolean
  avatar_url?: string | null
  online: boolean
  unread: number
  last_message: { body: string; created_at: string | null; mine: boolean } | null
}

export type ChatMessage = {
  id: number
  sender_id: number
  recipient_id: number
  body: string
  created_at: string | null
  read_at: string | null
  mine: boolean
}

export type ChatPoll = {
  latest_id: number
  messages: ChatMessage[]
  unread: Record<string, number>
  unread_total: number
  /** newest message of mine each person has read, by their id */
  seen?: Record<string, number>
  online: number[]
}

const BASE = '/api/v1/chat'

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const b = await res.json()
      if (b?.detail) detail = typeof b.detail === 'string' ? b.detail : detail
    } catch {
      /* ignore */
    }
    throw new Error(detail)
  }
  return res.json() as Promise<T>
}

export async function fetchChatContacts(): Promise<ChatContact[]> {
  const r = await json<{ contacts: ChatContact[] }>(await authenticatedFetch(`${BASE}/contacts`))
  return r.contacts || []
}

export async function fetchConversation(userId: number, opts: { beforeId?: number } = {}) {
  const q = opts.beforeId ? `?before_id=${opts.beforeId}` : ''
  return json<{ messages: ChatMessage[]; online: boolean }>(await authenticatedFetch(`${BASE}/with/${userId}${q}`))
}

export async function sendChatMessage(userId: number, body: string): Promise<ChatMessage> {
  return json<ChatMessage>(
    await authenticatedFetch(`${BASE}/with/${userId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    }),
  )
}

export async function markChatRead(userId: number): Promise<void> {
  await authenticatedFetch(`${BASE}/with/${userId}/read`, { method: 'POST' })
}

export async function pollChat(afterId: number | null): Promise<ChatPoll> {
  const q = afterId != null ? `?after_id=${afterId}` : ''
  return json<ChatPoll>(await authenticatedFetch(`${BASE}/poll${q}`))
}
