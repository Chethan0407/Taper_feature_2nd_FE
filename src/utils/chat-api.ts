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
  /** call signals sent to me since sig_after */
  signals?: CallSignal[]
  sig_latest?: number
}

export type CallSignalKind = 'ring' | 'accept' | 'decline' | 'busy' | 'offer' | 'answer' | 'ice' | 'hangup'
export type CallSignal = {
  id: number
  call_id: string
  from_id: number
  kind: CallSignalKind
  data: string | null
  created_at: string | null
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

export async function pollChat(afterId: number | null, sigAfter: number | null = null): Promise<ChatPoll> {
  const p = new URLSearchParams()
  if (afterId != null) p.set('after_id', String(afterId))
  if (sigAfter != null) p.set('sig_after', String(sigAfter))
  const q = p.toString() ? `?${p}` : ''
  return json<ChatPoll>(await authenticatedFetch(`${BASE}/poll${q}`))
}

export async function sendCallSignal(userId: number, callId: string, kind: CallSignalKind, data?: string) {
  await json<{ id: number }>(
    await authenticatedFetch(`${BASE}/call/${userId}/signal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ call_id: callId, kind, data: data ?? null }),
    }),
  )
}

export async function fetchCallSignals(afterId: number): Promise<{ latest_id: number; signals: CallSignal[] }> {
  return json(await authenticatedFetch(`${BASE}/call/signals?after_id=${afterId}`))
}
