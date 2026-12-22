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
import { useCallStore } from '@/stores/call'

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
  /** X on the chat box hides it until Chat is clicked again (sidebar), or a message arrives. */
  const dockHidden = ref(localStorage.getItem('tapeout_chat_hidden') === '1')
  function setHidden(v: boolean) {
    dockHidden.value = v
    if (v) listOpen.value = false
    try {
      localStorage.setItem('tapeout_chat_hidden', v ? '1' : '0')
    } catch {
      /* ignore */
    }
  }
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

  function toggleList(open?: boolean) {
    listOpen.value = open ?? (dockHidden.value ? true : !listOpen.value)
    if (listOpen.value) {
      setHidden(false)
      void loadContacts()
      askNotificationPermission()
    }
  }

  /** Asked once, on a click, so the browser allows it. */
  function askNotificationPermission() {
    try {
      if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission()
    } catch {
      /* unsupported */
    }
  }

  let audioCtx: AudioContext | null = null
  function ping() {
    try {
      audioCtx ||= new AudioContext()
      const t = audioCtx.currentTime
      for (const [i, f] of [880, 1320].entries()) {
        const o = audioCtx.createOscillator()
        const g = audioCtx.createGain()
        o.type = 'sine'
        o.frequency.value = f
        g.gain.setValueAtTime(0.0001, t + i * 0.12)
        g.gain.exponentialRampToValueAtTime(0.12, t + i * 0.12 + 0.02)
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.25)
        o.connect(g).connect(audioCtx.destination)
        o.start(t + i * 0.12)
        o.stop(t + i * 0.12 + 0.3)
      }
    } catch {
      /* browsers may block sound until the page is clicked */
    }
  }

  // Unread count in the browser tab title, e.g. "(2) TapeOutOps"
  let baseTitle = ''
  function updateTitle() {
    const cur = document.title.replace(/^\(\d+\)\s*/, '')
    baseTitle = cur || baseTitle
    const n = unreadTotal.value
    document.title = n ? `(${n}) ${baseTitle}` : baseTitle
  }

  function alertIncoming(from: number, last: ChatMessage) {
    ping()
    if (document.visibilityState === 'visible') return
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        const n = new Notification(contact(from)?.name || 'New message', { body: last.body.slice(0, 140), tag: `chat-${from}` })
        n.onclick = () => {
          window.focus()
          openChat(from)
          n.close()
        }
      }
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
      const call = useCallStore()
      const r = await pollChat(latestId, call.getSigAfter())
      if (call.getSigAfter() == null) call.setSigAfter(r.sig_latest ?? 0)
      else call.handleSignals(r.signals)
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
          const incoming = msgs.filter((m) => !m.mine)
          if (incoming.length) {
            const w = windows.value.find((x) => x.userId === other)
            if (w) {
              w.minimized = false
            } else {
              windows.value.unshift({ userId: other, minimized: false })
              if (windows.value.length > MAX_WINDOWS) windows.value.pop()
              if (!loaded[other]) void loadConversation(other).catch(() => undefined)
            }
            saveOpen()
            alertIncoming(other, incoming[incoming.length - 1])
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
      updateTitle()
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
    useCallStore().setChatPoster((userId, body) => void send(userId, body).catch(() => undefined))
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
    useCallStore().reset()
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
    dockHidden,
    setHidden,
    error,
    contact,
    toggleList,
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
