<template>
  <section
    class="flex w-[19rem] flex-col overflow-hidden rounded-t-lg border border-b-0 border-zinc-200 bg-white shadow-[0_-4px_24px_rgba(0,0,0,0.08)] dark:border-zinc-800 dark:bg-[#141416] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.5)]"
    :data-testid="`chat-window-${userId}`"
    role="dialog"
    :aria-label="`Chat with ${name}`"
  >
    <!-- Header -->
    <header
      class="flex h-11 shrink-0 cursor-pointer select-none items-center gap-2 px-3"
      :class="unread && minimized ? 'bg-emerald-600 text-white' : 'border-b border-zinc-200 dark:border-zinc-800'"
      @click="chat.toggleMinimize(userId)"
    >
      <span class="relative">
        <span class="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold" :class="avatarTone(userId)">{{ initials(name) }}</span>
        <span v-if="isOnline" class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-[#141416]"></span>
      </span>
      <span class="min-w-0 flex-1 leading-tight">
        <span class="block truncate text-sm font-medium" :class="unread && minimized ? '' : 'text-zinc-900 dark:text-zinc-100'">{{ name }}</span>
        <span v-if="!minimized && subtitle" class="block truncate text-[11px] text-zinc-500">{{ subtitle }}</span>
      </span>
      <button
        v-if="!minimized"
        type="button"
        class="rounded p-1 opacity-70 hover:bg-black/5 hover:opacity-100 disabled:opacity-30 dark:hover:bg-white/10"
        :aria-label="`Voice call ${name}`"
        :title="isOnline ? `Voice call ${firstName}` : `${firstName} is offline — they'll see a missed call`"
        :disabled="call.inCall"
        :data-testid="`chat-call-${userId}`"
        @click.stop="call.startCall(userId)"
      >
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
      </button>
      <span v-if="unread && minimized" class="rounded-full bg-white/25 px-1.5 text-[11px] font-semibold tabular-nums">{{ unread }}</span>
      <button
        type="button"
        class="rounded p-1 opacity-70 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
        :aria-label="minimized ? 'Expand chat' : 'Minimize chat'"
        @click.stop="chat.toggleMinimize(userId)"
      >
        <svg class="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path v-if="minimized" d="M3 10l5-5 5 5" /><path v-else d="M3 8h10" /></svg>
      </button>
      <button
        type="button"
        class="rounded p-1 opacity-70 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
        aria-label="Close chat"
        :data-testid="`chat-close-${userId}`"
        @click.stop="chat.closeChat(userId)"
      >
        <svg class="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 4l8 8M12 4l-8 8" /></svg>
      </button>
    </header>

    <template v-if="!minimized">
      <!-- Messages -->
      <div ref="scroller" class="h-80 overflow-y-auto px-3 py-2" @scroll="onScroll">
        <button
          v-if="chat.hasOlder[userId]"
          type="button"
          class="mx-auto mb-2 block text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
          @click="loadOlder"
        >
          Load earlier messages
        </button>
        <p v-if="!chat.loaded[userId]" class="py-10 text-center text-xs text-zinc-400">Loading…</p>
        <div v-else-if="!messages.length" class="flex h-full flex-col items-center justify-center text-center">
          <span class="mb-2 flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold" :class="avatarTone(userId)">{{ initials(name) }}</span>
          <p class="text-sm font-medium text-zinc-800 dark:text-zinc-200">{{ name }}</p>
          <p class="text-xs text-zinc-500">Say hi. Only you and {{ firstName }} can see this.</p>
        </div>
        <template v-for="(m, i) in messages" :key="m.id">
          <p v-if="showDay(i)" class="my-3 text-center text-[11px] text-zinc-400">{{ dayLabel(m.created_at) }}</p>
          <div class="flex" :class="[m.mine ? 'justify-end' : 'justify-start', groupedWithPrev(i) ? 'mt-0.5' : 'mt-2']">
            <div
              class="max-w-[85%] whitespace-pre-wrap break-words px-3 py-1.5 text-sm leading-snug"
              :class="m.mine
                ? 'rounded-2xl rounded-br-md bg-emerald-600 text-white'
                : 'rounded-2xl rounded-bl-md bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'"
              :title="clockTime(m.created_at)"
              data-testid="chat-message"
            >{{ m.body }}</div>
          </div>
          <p
            v-if="!groupedWithNext(i)"
            class="mt-0.5 text-[10px] text-zinc-400"
            :class="m.mine ? 'text-right' : 'text-left'"
          >
            {{ clockTime(m.created_at) }}<template v-if="m.mine && i === lastMineIndex && m.read_at"> · Seen</template>
          </p>
        </template>
      </div>

      <!-- Composer -->
      <form class="flex items-end gap-2 border-t border-zinc-200 p-2 dark:border-zinc-800" @submit.prevent="submit">
        <textarea
          ref="input"
          v-model="draft"
          rows="1"
          :placeholder="`Message ${firstName}`"
          class="max-h-28 min-h-[2.25rem] flex-1 resize-none rounded-md border-0 bg-zinc-100 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:bg-zinc-800 dark:text-zinc-100"
          :data-testid="`chat-input-${userId}`"
          @keydown.enter.exact.prevent="submit"
          @input="autoGrow"
          @focus="chat.markRead(userId)"
        ></textarea>
        <button
          type="submit"
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-emerald-600 hover:bg-emerald-50 disabled:text-zinc-300 disabled:hover:bg-transparent dark:hover:bg-emerald-500/10 dark:disabled:text-zinc-600"
          :disabled="!draft.trim() || sending"
          aria-label="Send"
          :data-testid="`chat-send-${userId}`"
        >
          <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M3.1 2.6a.75.75 0 0 1 .82-.1l13.5 6.75a.75.75 0 0 1 0 1.34L3.92 17.34a.75.75 0 0 1-1.05-.87L4.6 10 2.87 3.53a.75.75 0 0 1 .23-.93ZM6 10.75l-1.2 4.4L14.55 10 4.8 4.85l1.2 4.4h5.25a.75.75 0 0 1 0 1.5H6Z" /></svg>
        </button>
      </form>
      <p v-if="sendError" class="px-3 pb-2 text-xs text-red-600">{{ sendError }}</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useChatStore } from '@/stores/chat'
import { useCallStore } from '@/stores/call'
import { avatarTone, clockTime, dayLabel, initials } from './chatFormat'

const props = defineProps<{ userId: number; minimized: boolean }>()
const chat = useChatStore()
const call = useCallStore()

const scroller = ref<HTMLElement | null>(null)
const input = ref<HTMLTextAreaElement | null>(null)
const draft = ref('')
const sending = ref(false)
const sendError = ref<string | null>(null)
let stickToBottom = true

const name = computed(() => chat.contact(props.userId)?.name || 'Teammate')
const subtitle = computed(() => {
  const c = chat.contact(props.userId)
  const where = c?.support ? 'TapeOutOps support' : c?.same_company === false ? c?.company : ''
  const status = isOnline.value ? 'Active now' : ''
  return [where, status].filter(Boolean).join(' · ')
})
const firstName = computed(() => name.value.split(/\s+/)[0])
const isOnline = computed(() => chat.online.has(props.userId))
const unread = computed(() => chat.unread[props.userId] || 0)
const messages = computed(() => chat.conversations[props.userId] || [])
const lastMineIndex = computed(() => {
  for (let i = messages.value.length - 1; i >= 0; i--) if (messages.value[i].mine) return i
  return -1
})

const sameDay = (a: string | null, b: string | null) => !!a && !!b && new Date(a).toDateString() === new Date(b).toDateString()
const close = (a: string | null, b: string | null) => !!a && !!b && Math.abs(new Date(a).getTime() - new Date(b).getTime()) < 5 * 60_000

function showDay(i: number) {
  return i === 0 || !sameDay(messages.value[i - 1].created_at, messages.value[i].created_at)
}
function groupedWithPrev(i: number) {
  const p = messages.value[i - 1]
  const m = messages.value[i]
  return !!p && p.mine === m.mine && close(p.created_at, m.created_at) && !showDay(i)
}
function groupedWithNext(i: number) {
  return i + 1 < messages.value.length && groupedWithPrev(i + 1)
}

function scrollToBottom() {
  nextTick(() => {
    if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight
  })
}
function onScroll() {
  const el = scroller.value
  if (el) stickToBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40
}
function autoGrow() {
  const el = input.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 112)}px`
}

async function loadOlder() {
  const el = scroller.value
  const before = el ? el.scrollHeight - el.scrollTop : 0
  await chat.loadOlder(props.userId)
  nextTick(() => {
    if (el) el.scrollTop = el.scrollHeight - before
  })
}

async function submit() {
  const text = draft.value.trim()
  if (!text || sending.value) return
  sending.value = true
  sendError.value = null
  try {
    await chat.send(props.userId, text)
    draft.value = ''
    stickToBottom = true
    nextTick(autoGrow)
    scrollToBottom()
  } catch (e) {
    sendError.value = e instanceof Error ? e.message : 'Message not sent'
  } finally {
    sending.value = false
    input.value?.focus()
  }
}

watch(() => messages.value.length, () => { if (stickToBottom) scrollToBottom() })
watch(() => props.minimized, (m) => {
  if (!m) {
    stickToBottom = true
    scrollToBottom()
    nextTick(() => input.value?.focus())
  }
})
onMounted(() => {
  scrollToBottom()
  if (!props.minimized) input.value?.focus()
})
</script>
