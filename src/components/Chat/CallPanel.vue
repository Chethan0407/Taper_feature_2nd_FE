<template>
  <!-- Voice call card: ringing, connecting, live, ended. Peer-to-peer audio, nothing recorded. -->
  <transition name="call-pop">
    <div
      v-if="call.status !== 'idle'"
      class="fixed left-1/2 top-4 z-[60] w-[22rem] -translate-x-1/2 rounded-2xl border border-zinc-200 bg-white/95 p-4 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.35)] backdrop-blur dark:border-zinc-800 dark:bg-[#141416]/95"
      role="dialog"
      aria-live="polite"
      :aria-label="`Voice call with ${name}`"
      data-testid="call-panel"
      :data-status="call.status"
    >
      <div class="flex items-center gap-3">
        <span class="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold" :class="avatarTone(call.peerId || 0)">
          {{ initials(name) }}
          <span
            v-if="call.status === 'incoming' || call.status === 'outgoing'"
            class="absolute inset-0 animate-ping rounded-full ring-2 ring-emerald-400/60"
          ></span>
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">{{ name }}</p>
          <p class="text-xs text-zinc-500 tabular-nums" data-testid="call-status-text">{{ statusText }}</p>
        </div>

        <template v-if="call.status === 'incoming'">
          <button type="button" class="call-btn bg-red-500 hover:bg-red-600" aria-label="Decline call" data-testid="call-decline" @click="call.decline()">
            <PhoneOff class="h-4 w-4" />
          </button>
          <button type="button" class="call-btn bg-emerald-500 hover:bg-emerald-600" aria-label="Accept call" data-testid="call-accept" @click="call.accept()">
            <Phone class="h-4 w-4" />
          </button>
        </template>

        <template v-else-if="call.inCall">
          <button
            v-if="call.status === 'active' || call.status === 'connecting'"
            type="button"
            class="call-btn"
            :class="call.muted ? 'bg-zinc-700 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'"
            :aria-label="call.muted ? 'Unmute' : 'Mute'"
            :aria-pressed="call.muted"
            data-testid="call-mute"
            @click="call.toggleMute()"
          >
            <MicOff v-if="call.muted" class="h-4 w-4" />
            <Mic v-else class="h-4 w-4" />
          </button>
          <button type="button" class="call-btn bg-red-500 hover:bg-red-600" aria-label="Hang up" data-testid="call-hangup" @click="call.hangup()">
            <PhoneOff class="h-4 w-4" />
          </button>
        </template>
      </div>
      <p v-if="call.status === 'active'" class="mt-2 text-[11px] text-zinc-400">Direct audio between you two · not recorded</p>
      <audio ref="remote" autoplay playsinline class="hidden"></audio>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Mic, MicOff, Phone, PhoneOff } from 'lucide-vue-next'
import { useCallStore, fmt } from '@/stores/call'
import { useChatStore } from '@/stores/chat'
import { avatarTone, initials } from './chatFormat'

const call = useCallStore()
const chat = useChatStore()
const remote = ref<HTMLAudioElement | null>(null)

const name = computed(() => (call.peerId != null && chat.contact(call.peerId)?.name) || 'Teammate')
const statusText = computed(() => {
  switch (call.status) {
    case 'incoming': return 'Incoming voice call…'
    case 'outgoing': return 'Calling…'
    case 'connecting': return 'Connecting…'
    case 'active': return `On call · ${fmt(call.duration)}`
    case 'ended': return call.endedReason || 'Call ended'
    default: return ''
  }
})

watch(
  () => [call.remoteStream, remote.value] as const,
  ([stream, el]) => {
    if (!el) return
    el.srcObject = stream
    if (stream) void el.play().catch(() => undefined)
  },
)
</script>

<style scoped>
.call-btn {
  display: inline-flex;
  height: 2.25rem;
  width: 2.25rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  color: white;
  transition: background-color 0.15s ease, transform 0.15s ease;
}
.call-btn:active { transform: scale(0.94); }
.call-pop-enter-active, .call-pop-leave-active { transition: opacity 0.18s ease, transform 0.18s ease; }
.call-pop-enter-from, .call-pop-leave-to { opacity: 0; transform: translate(-50%, -8px); }
</style>
