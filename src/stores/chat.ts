import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import {
  fetchChatContacts,
  fetchConversation,
  markChatRead,
  pollChat,
  sendChatMessage,
  type ChatContact,
  type ChatMessage,
} from '@/utils/chat-api'

const OPEN_KEY = 'tapeout_chat_open'
const MAX_WINDOWS = 3

type ChatWindow = { userId: number; minimized: boolean }

/**
 * Team chat (1:1). Polls the server every few seconds while the app is open,
 * keeps a small row of chat windows docked at the bottom of the screen.
 */
export const useChatStore = defineStore('chat', () => {
  const contacts = ref<ChatContact[]>([])
  const conversations = reactive<Record<number, ChatMessage[]>>({})
  const loaded = reactive<Record<number, boolean>>({})
  const hasOlder = reactive<Record<number, boolean>>({})
  const unread = reactive<Record<number, number>>({})
  const online = ref<Set<number>>(new Set())
  const windows = ref<ChatWindow[]>(readOpen())
  const listOpen = ref(false)
  const error = ref<string | null>(null)
  let latestId: number | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let running = false

  const unreadTotal = computed(() => Object.values(unread).reduce((a, b) => a + (b || 0), 0))

  function readOpen(): ChatWindow[] {
    try {
      const v = JSON.parse(sessionStorage.getItem(OPEN_KEY) || '[]')
      return Array.isArray(v) ? v.filter((w) => typeof w?.userId === 'number').slice(0, MAX_WINDOWS) : []
    } catch {
      return []
    }
  }
  function saveOpen() {
    try {
      sessionStorage.setItem(OPEN_KEY, JSON.stringify(windows.value))
    } catch {
      /* ignore */
    }
  }

  function contact(userId: number) {
    return contacts.value.find((c) => c.id === userId)
  }

  async function loadContacts() {
    try {
      contacts.value = await fetchChatContacts()
      for (const c of contacts.value) unread[c.id] = c.unread
      online.value = new Set(contacts.value.filter((c) => c.online).map((c) => c.id))
      error.value = null
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Could not load teammates'
    }
  }

  function addMessages(otherId: number, msgs: ChatMessage[]) {
    const list = conversations[otherId] || (conversations[otherId] = [])
    const seen = new Set(list.map((m) => m.id))
    let added = false
    for (const m of msgs) {
      if (!seen.has(m.id)) {
        list.push(m)
        seen.add(m.id)
        added = true
      } else {
        const i = list.findIndex((x) => x.id === m.id)
        if (i >= 0) list[i] = m
      }
    }
    if (added) list.sort((a, b) => a.id - b.id)
  }

  async function loadConversation(userId: number) {
    const r = await fetchConversation(userId)
    addMessages(userId, r.messages)
    hasOlder[userId] = r.messages.length >= 50
    loaded[userId] = true
    unread[userId] = 0
    if (r.online) online.value.add(userId)
  }

  async function loadOlder(userId: number) {
    const first = conversations[userId]?.[0]
    if (!first) return
    const r = await fetchConversation(userId, { beforeId: first.id })
    addMessages(userId, r.messages)
    hasOlder[userId] = r.messages.length >= 50
  }

  function isActive(userId: number) {
    const w = windows.value.find((x) => x.userId === userId)
    return !!w && !w.minimized && document.visibilityState === 'visible'
  }

  async function markRead(userId: number) {
    if (!unread[userId]) return
    unread[userId] = 0
    try {
      await markChatRead(userId)
    } catch {
      /* next poll will correct it */
    }
  }

  function openChat(userId: number, opts: { focus?: boolean } = {}) {
    const existing = windows.value.find((w) => w.userId === userId)
    if (existing) {
      existing.minimized = false
    } else {
      windows.value.unshift({ userId, minimized: false })
      if (windows.value.length > MAX_WINDOWS) windows.value.pop()
    }
    saveOpen()
    if (!loaded[userId]) void loadConversation(userId).catch(() => undefined)
    else void markRead(userId)
    if (opts.focus !== false) listOpen.value = false
  }

  function closeChat(userId: number) {
    windows.value = windows.value.filter((w) => w.userId !== userId)
    saveOpen()
  }

  function toggleMinimize(userId: number) {
    const w = windows.value.find((x) => x.userId === userId)
    if (!w) return
    w.minimized = !w.minimized
    saveOpen()
    if (!w.minimized) void markRead(userId)
  }

  async function send(userId: number, body: string) {
    const text = body.trim()
    if (!text) return
    const msg = await sendChatMessage(userId, text)
    addMessages(userId, [msg])
    if (latestId == null || msg.id > latestId) latestId = msg.id
    const c = contact(userId)
    if (c) {
      c.last_message = { body: msg.body, created_at: msg.created_at, mine: true }
      contacts.value = [c, ...contacts.value.filter((x) => x.id !== userId)]
    }
  }

  async function tick() {
    try {
      const r = await pollChat(latestId)
      const first = latestId == null
      latestId = Math.max(latestId ?? 0, r.latest_id)
      online.value = new Set(r.online)
      let unknownSender = false
      if (!first) {
        const byOther: Record<number, ChatMessage[]> = {}
        for (const m of r.messages) {
          const other = m.mine ? m.recipient_id : m.sender_id
          ;(byOther[other] ||= []).push(m)
        }
        for (const [k, msgs] of Object.entries(byOther)) {
          const other = Number(k)
          if (loaded[other]) addMessages(other, msgs)
          const last = msgs[msgs.length - 1]
          const c = contact(other)
          if (c) {
            c.last_message = { body: last.body, created_at: last.created_at, mine: last.mine }
            contacts.value = [c, ...contacts.value.filter((x) => x.id !== other)]
          } else {
            unknownSender = true
          }
          // A new message from someone pops their chat open, like Google Chat.
          if (msgs.some((m) => !m.mine) && !windows.value.some((w) => w.userId === other)) {
            windows.value.unshift({ userId: other, minimized: false })
            if (windows.value.length > MAX_WINDOWS) windows.value.pop()
            saveOpen()
            if (!loaded[other]) void loadConversation(other).catch(() => undefined)
          }
        }
      }
      for (const [k, upTo] of Object.entries(r.seen || {})) {
        for (const m of conversations[Number(k)] || []) {
          if (m.mine && !m.read_at && m.id <= upTo) m.read_at = new Date().toISOString()
        }
      }
      for (const c of contacts.value) unread[c.id] = r.unread[String(c.id)] || 0
      for (const [k, n] of Object.entries(r.unread)) unread[Number(k)] = n
      for (const w of windows.value) if (unread[w.userId] && isActive(w.userId) && loaded[w.userId]) void markRead(w.userId)
      if (unknownSender) void loadContacts()
      error.value = null
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Chat is offline'
    }
  }

  function schedule() {
    if (!running) return
    const delay = document.visibilityState === 'visible' ? 4000 : 20000
    timer = setTimeout(async () => {
      await tick()
      schedule()
    }, delay)
  }

  const onVisible = () => {
    if (!running || document.visibilityState !== 'visible') return
    if (timer) clearTimeout(timer)
    void tick().then(schedule)
  }

  async function start() {
    if (running) return
    running = true
    await loadContacts()
    await tick()
    for (const w of windows.value) if (!loaded[w.userId]) void loadConversation(w.userId).catch(() => undefined)
    document.addEventListener('visibilitychange', onVisible)
    schedule()
  }

  function stop() {
    running = false
    if (timer) clearTimeout(timer)
    timer = null
    document.removeEventListener('visibilitychange', onVisible)
  }

  function reset() {
    stop()
    contacts.value = []
    windows.value = []
    latestId = null
    for (const k of Object.keys(conversations)) delete conversations[Number(k)]
    for (const k of Object.keys(loaded)) delete loaded[Number(k)]
    for (const k of Object.keys(unread)) delete unread[Number(k)]
    try {
      sessionStorage.removeItem(OPEN_KEY)
    } catch {
      /* ignore */
    }
  }

  return {
    contacts,
    conversations,
    loaded,
    hasOlder,
    unread,
    unreadTotal,
    online,
    windows,
    listOpen,
    error,
    contact,
    loadContacts,
    loadOlder,
    openChat,
    closeChat,
    toggleMinimize,
    markRead,
    send,
    start,
    stop,
    reset,
  }
})
