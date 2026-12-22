<template>
  <div class="pointer-events-none fixed bottom-0 right-4 z-40 flex flex-row-reverse items-end gap-3" data-testid="chat-dock">
    <!-- Teammates list / launcher -->
    <div class="pointer-events-auto w-[17rem] overflow-hidden rounded-t-lg border border-b-0 border-zinc-200 bg-white shadow-[0_-4px_24px_rgba(0,0,0,0.08)] dark:border-zinc-800 dark:bg-[#141416] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.5)]">
      <button
        type="button"
        class="flex h-11 w-full items-center gap-2 px-3 text-left"
        :class="chat.listOpen ? 'border-b border-zinc-200 dark:border-zinc-800' : ''"
        data-testid="chat-launcher"
        :aria-expanded="chat.listOpen"
        @click="toggleList"
      >
        <svg class="h-4 w-4 text-zinc-500" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 4.5h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-3.5 3v-3H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z" stroke-linejoin="round" /></svg>
        <span class="flex-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">Chat</span>
        <span v-if="chat.unreadTotal" class="rounded-full bg-emerald-600 px-1.5 text-[11px] font-semibold tabular-nums text-white" data-testid="chat-unread-total">{{ chat.unreadTotal }}</span>
        <span v-else-if="onlineCount" class="text-xs text-zinc-400">{{ onlineCount }} online</span>
        <svg class="h-3.5 w-3.5 text-zinc-400 transition-transform" :class="chat.listOpen ? '' : 'rotate-180'" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6l4 4 4-4" /></svg>
      </button>

      <div v-if="chat.listOpen" class="flex max-h-[26rem] flex-col">
        <div class="p-2">
          <input
            v-model="query"
            type="search"
            placeholder="Find a teammate"
            class="w-full rounded-md border-0 bg-zinc-100 px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:bg-zinc-800 dark:text-zinc-100"
            data-testid="chat-search"
          />
        </div>
        <ul class="flex-1 overflow-y-auto pb-1" data-testid="chat-contacts">
          <li v-for="c in filtered" :key="c.id">
            <button
              type="button"
              class="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-zinc-50 dark:hover:bg-white/5"
              :data-testid="`chat-contact-${c.id}`"
              @click="chat.openChat(c.id)"
            >
              <span class="relative shrink-0">
                <span class="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold" :class="avatarTone(c.id)">{{ initials(c.name) }}</span>
                <span v-if="chat.online.has(c.id)" class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-[#141416]"></span>
              </span>
              <span class="min-w-0 flex-1">
                <span class="flex items-baseline gap-2">
                  <span class="truncate text-sm text-zinc-900 dark:text-zinc-100" :class="chat.unread[c.id] ? 'font-semibold' : ''">{{ c.name }}</span>
                  <span v-if="c.last_message" class="ml-auto shrink-0 text-[10px] text-zinc-400">{{ shortAgo(c.last_message.created_at) }}</span>
                </span>
                <span class="flex items-center gap-2">
                  <span class="truncate text-xs" :class="chat.unread[c.id] ? 'font-medium text-zinc-800 dark:text-zinc-200' : 'text-zinc-500'">
                    <template v-if="c.last_message">{{ c.last_message.mine ? 'You: ' : '' }}{{ c.last_message.body }}</template>
                    <template v-else>{{ c.email }}</template>
                  </span>
                  <span v-if="chat.unread[c.id]" class="ml-auto shrink-0 rounded-full bg-emerald-600 px-1.5 text-[10px] font-semibold tabular-nums text-white">{{ chat.unread[c.id] }}</span>
                </span>
              </span>
            </button>
          </li>
          <li v-if="!filtered.length" class="px-3 py-6 text-center text-xs text-zinc-500">
            <template v-if="chat.error">{{ chat.error }}</template>
            <template v-else-if="query">No one matches “{{ query }}”.</template>
            <template v-else>No teammates yet. Invite people from Settings → Team.</template>
          </li>
        </ul>
      </div>
    </div>

    <!-- Open chats -->
    <ChatWindow
      v-for="(w, i) in chat.windows"
      :key="w.userId"
      :user-id="w.userId"
      :minimized="w.minimized"
      class="pointer-events-auto"
      :class="i > 0 ? 'hidden lg:flex' : 'hidden sm:flex'"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useChatStore } from '@/stores/chat'
import ChatWindow from './ChatWindow.vue'
import { avatarTone, initials, shortAgo } from './chatFormat'

const chat = useChatStore()
const query = ref('')

const onlineCount = computed(() => chat.contacts.filter((c) => chat.online.has(c.id)).length)
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = q
    ? chat.contacts.filter((c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q))
    : chat.contacts
  return [...list].sort((a, b) => {
    const ua = chat.unread[a.id] ? 1 : 0
    const ub = chat.unread[b.id] ? 1 : 0
    if (ua !== ub) return ub - ua
    const ta = a.last_message?.created_at ? new Date(a.last_message.created_at).getTime() : 0
    const tb = b.last_message?.created_at ? new Date(b.last_message.created_at).getTime() : 0
    if (ta !== tb) return tb - ta
    const oa = chat.online.has(a.id) ? 1 : 0
    const ob = chat.online.has(b.id) ? 1 : 0
    if (oa !== ob) return ob - oa
    return a.name.localeCompare(b.name)
  })
})

function toggleList() {
  chat.listOpen = !chat.listOpen
  if (chat.listOpen) void chat.loadContacts()
}

onMounted(() => void chat.start())
onBeforeUnmount(() => chat.stop())
</script>
