<template>
  <CallPanel />
  <div class="pointer-events-none fixed bottom-0 right-4 z-40 flex flex-row-reverse items-end gap-3" data-testid="chat-dock">
    <!-- Teammates list / launcher -->
    <div
      v-if="!chat.dockHidden"
      class="pointer-events-auto flex flex-col overflow-hidden rounded-t-xl border border-b-0 border-zinc-200 bg-white shadow-[0_-8px_32px_rgba(0,0,0,0.12)] dark:border-zinc-800 dark:bg-[#141416] dark:shadow-[0_-8px_32px_rgba(0,0,0,0.55)]"
      :class="chat.listOpen ? 'w-[22rem]' : 'w-auto'"
      data-testid="chat-panel"
    >
      <div
        class="flex h-12 shrink-0 cursor-pointer select-none items-center gap-2.5 pl-4 pr-2"
        :class="chat.listOpen ? 'border-b border-zinc-200 dark:border-zinc-800' : ''"
        data-testid="chat-launcher"
        role="button"
        :aria-expanded="chat.listOpen"
        @click="chat.toggleList()"
      >
        <svg class="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-400" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 4.5h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-3.5 3v-3H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z" stroke-linejoin="round" /></svg>
        <span class="text-[15px] font-semibold text-zinc-900 dark:text-zinc-100">Chat</span>
        <span v-if="chat.unreadTotal" class="rounded-full bg-emerald-600 px-1.5 text-[11px] font-semibold tabular-nums text-white" data-testid="chat-unread-total">{{ chat.unreadTotal }}</span>
        <span v-if="onlineCount" class="flex items-center gap-1 text-xs text-zinc-500"><span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>{{ onlineCount }} online</span>
        <span class="flex-1"></span>
        <button
          type="button"
          class="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
          :aria-label="chat.listOpen ? 'Minimize chat list' : 'Open chat list'"
          @click.stop="chat.toggleList()"
        >
          <svg class="h-4 w-4 transition-transform" :class="chat.listOpen ? '' : 'rotate-180'" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6l4 4 4-4" /></svg>
        </button>
        <button
          type="button"
          class="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
          aria-label="Close chat"
          title="Close (open again from Chat in the menu)"
          data-testid="chat-dock-close"
          @click.stop="chat.setHidden(true)"
        >
          <svg class="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </button>
      </div>

      <div v-if="chat.listOpen" class="flex h-[min(34rem,calc(100vh-9rem))] flex-col">
        <div class="p-3 pb-2">
          <div class="relative">
            <svg class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="9" cy="9" r="5.5" /><path d="M13 13l3.5 3.5" /></svg>
            <input
              v-model="query"
              type="search"
              placeholder="Search people or companies"
              class="w-full rounded-full border-0 bg-zinc-100 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 dark:bg-zinc-800 dark:text-zinc-100"
              data-testid="chat-search"
            />
          </div>
        </div>
        <div class="flex-1 overflow-y-auto pb-2" data-testid="chat-contacts">
          <template v-for="group in groups" :key="group.label">
            <p v-if="group.items.length" class="px-4 pb-1 pt-3 text-xs font-medium text-zinc-500">{{ group.label }} · {{ group.items.length }}</p>
            <button
              v-for="c in group.items"
              :key="c.id"
              type="button"
              class="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-white/5"
              :data-testid="`chat-contact-${c.id}`"
              @click="chat.openChat(c.id)"
            >
              <span class="relative shrink-0">
                <img v-if="c.avatar_url" :src="c.avatar_url" alt="" class="h-10 w-10 rounded-full object-cover" />
                <span v-else class="flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold" :class="avatarTone(c.id)">{{ initials(c.name) }}</span>
                <span
                  class="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-[#141416]"
                  :class="chat.online.has(c.id) ? 'bg-emerald-500' : 'bg-zinc-300 dark:bg-zinc-600'"
                ></span>
              </span>
              <span class="min-w-0 flex-1">
                <span class="flex items-baseline gap-2">
                  <span class="truncate text-sm text-zinc-900 dark:text-zinc-100" :class="chat.unread[c.id] ? 'font-semibold' : 'font-medium'">{{ c.name }}</span>
                  <span v-if="c.support" class="shrink-0 rounded bg-emerald-500/10 px-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">Support</span>
                  <span v-else-if="c.same_company === false && c.company" class="min-w-0 shrink truncate text-[11px] text-zinc-400">{{ c.company }}</span>
                  <span v-if="c.last_message" class="ml-auto shrink-0 text-[11px] text-zinc-400">{{ shortAgo(c.last_message.created_at) }}</span>
                </span>
                <span class="mt-0.5 flex items-center gap-2">
                  <span class="truncate text-[13px]" :class="chat.unread[c.id] ? 'font-medium text-zinc-800 dark:text-zinc-200' : 'text-zinc-500'">
                    <template v-if="c.last_message">{{ c.last_message.mine ? 'You: ' : '' }}{{ c.last_message.body }}</template>
                    <template v-else>{{ chat.online.has(c.id) ? 'Active now' : c.email }}</template>
                  </span>
                  <span v-if="chat.unread[c.id]" class="ml-auto shrink-0 rounded-full bg-emerald-600 px-1.5 text-[11px] font-semibold tabular-nums text-white">{{ chat.unread[c.id] }}</span>
                </span>
              </span>
            </button>
          </template>
          <div v-if="!filtered.length" class="flex h-full flex-col items-center justify-center px-8 text-center">
            <svg class="mb-3 h-10 w-10 text-zinc-300 dark:text-zinc-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 19c.8-3.3 3.4-5 6.5-5s5.7 1.7 6.5 5" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14.2c2.6-.3 4.8 1.2 5.5 4" /></svg>
            <template v-if="chat.error"><p class="text-sm text-zinc-500">{{ chat.error }}</p></template>
            <template v-else-if="query"><p class="text-sm text-zinc-500">No one matches “{{ query }}”.</p></template>
            <template v-else>
              <p class="text-sm font-medium text-zinc-800 dark:text-zinc-200">No teammates here yet</p>
              <p class="mt-1 text-xs text-zinc-500">Anyone with your company email shows up here automatically once they sign up.</p>
            </template>
          </div>
        </div>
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
import CallPanel from './CallPanel.vue'
import { avatarTone, initials, shortAgo } from './chatFormat'

const chat = useChatStore()
const query = ref('')

const onlineCount = computed(() => chat.contacts.filter((c) => chat.online.has(c.id)).length)
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = q
    ? chat.contacts.filter((c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || (c.company || '').toLowerCase().includes(q))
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

const groups = computed(() => [
  { label: 'Online', items: filtered.value.filter((c) => chat.online.has(c.id)) },
  { label: 'Offline', items: filtered.value.filter((c) => !chat.online.has(c.id)) },
])

onMounted(() => void chat.start())
onBeforeUnmount(() => chat.stop())
</script>
